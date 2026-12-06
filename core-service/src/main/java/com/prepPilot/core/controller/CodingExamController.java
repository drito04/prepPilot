package com.prepPilot.core.controller;

import com.prepPilot.core.model.CodeLanguage;
import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.security.AuthPrincipal;
import com.prepPilot.core.service.CodingPracticeService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CodingExamController {
    private final JdbcTemplate jdbc;
    private final CodingPracticeService practice;

    public record Allocation(@Min(1) int maxMarks) {}
    public record Answer(@NotBlank @Size(max=65536) String sourceCode, @NotNull CodeLanguage language) {}
    public record ProblemScore(UUID problemId, String title, int maxMarks, BigDecimal bestMarks) {}
    public record ExamResult(UUID id, String verdict, int testsPassed, int testsTotal, Integer runtimeMs,
                             String compileOutput, BigDecimal awardedMarks, int maxMarks, CodeLanguage language, java.time.OffsetDateTime createdAt) {}

    public record ExamOption(UUID id, String title) {}

    @GetMapping("/admin/coding-exams")
    @PreAuthorize("hasRole('ADMIN')")
    public List<ExamOption> availableExams() {
        return jdbc.query("""
                SELECT id,title FROM exams e WHERE owner_id IS NULL
                AND NOT EXISTS(SELECT 1 FROM exam_attempts a WHERE a.exam_id=e.id)
                ORDER BY title,id
                """, (rs,row) -> new ExamOption(rs.getObject(1,UUID.class),rs.getString(2)));
    }

    @PutMapping("/admin/exams/{examId}/coding-problems/{problemId}")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public Allocation assign(@PathVariable UUID examId, @PathVariable UUID problemId,
                             @Valid @RequestBody Allocation allocation) {

        var states = jdbc.queryForList("SELECT id FROM exams WHERE id=? AND owner_id IS NULL FOR UPDATE", UUID.class, examId);
        if (states.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Exam not found");
        if (Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM exam_attempts WHERE exam_id=?)", Boolean.class, examId)))
            throw new ApiException(HttpStatus.CONFLICT, "Students have already started this exam");
        practice.assessmentProblem(problemId);
        jdbc.update("""
                INSERT INTO exam_coding_problems(exam_id,problem_id,max_marks) VALUES (?,?,?)
                ON CONFLICT(exam_id,problem_id) DO UPDATE SET max_marks=excluded.max_marks
                """, examId, problemId, allocation.maxMarks());
        return allocation;
    }

    @GetMapping("/attempts/{attemptId}/coding")
    @PreAuthorize("hasRole('STUDENT')")
    public List<ProblemScore> scores(@AuthenticationPrincipal AuthPrincipal user, @PathVariable UUID attemptId) {

        var exams = jdbc.queryForList("SELECT exam_id FROM exam_attempts WHERE id=? AND student_id=? AND (coding_expires_at IS NOT NULL OR status <> 'IN_PROGRESS')", UUID.class, attemptId, user.userId());
        if (exams.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Attempt not found");
        return jdbc.query("""
                SELECT p.id,p.title,c.max_marks,CASE WHEN e.assigned_only THEN review.marks ELSE coalesce(b.awarded_marks,0) END
                FROM exam_coding_problems c JOIN coding_problems p ON p.id=c.problem_id
                JOIN exams e ON e.id=c.exam_id
                JOIN exam_attempts a ON a.exam_id=e.id AND a.id=?
                LEFT JOIN coding_attempt_best_marks b ON b.problem_id=p.id AND b.attempt_id=a.id
                LEFT JOIN assessment_coding_reviews review ON review.problem_id=p.id AND review.attempt_id=a.id
                    AND a.marks_released_at IS NOT NULL
                WHERE c.exam_id=? ORDER BY p.title,p.id
                """, (rs,row) -> new ProblemScore(rs.getObject(1,UUID.class),rs.getString(2),rs.getInt(3),rs.getBigDecimal(4)), attemptId, exams.getFirst());
    }

    @GetMapping("/attempts/{attemptId}/coding/{problemId}/history")
    @PreAuthorize("hasRole('STUDENT')")
    public List<ExamResult> history(@AuthenticationPrincipal AuthPrincipal user, @PathVariable UUID attemptId,
                                    @PathVariable UUID problemId) {
        return jdbc.query("""
                SELECT s.id,verdict,tests_passed,tests_total,runtime_ms,compile_output,
                    CASE WHEN e.assigned_only THEN NULL ELSE s.awarded_marks END,max_marks,language,created_at
                FROM code_submissions s JOIN exam_attempts a ON a.id=s.attempt_id JOIN exams e ON e.id=a.exam_id
                WHERE s.user_id=? AND s.attempt_id=? AND s.problem_id=?
                ORDER BY s.created_at DESC,s.id DESC LIMIT 100
                """, (rs,row) -> new ExamResult(rs.getObject(1,UUID.class),rs.getString(2),rs.getInt(3),
                rs.getInt(4),rs.getObject(5,Integer.class),rs.getString(6),rs.getBigDecimal(7),rs.getInt(8),CodeLanguage.valueOf(rs.getString(9)),rs.getObject(10,java.time.OffsetDateTime.class)),
                user.userId(),attemptId,problemId);
    }

    private int allocation(UUID user, UUID attempt, UUID problem, boolean lock) {
        if (lock) {
            // Recheck the clock and status after waiting for a previous submission or finalizer.
            var owned = jdbc.queryForList("SELECT id FROM exam_attempts WHERE id=? AND student_id=? FOR UPDATE",
                    UUID.class, attempt, user);
            if (owned.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Attempt not found");
        }
        var marks = jdbc.queryForList("""
                SELECT c.max_marks FROM exam_attempts a JOIN exam_coding_problems c ON c.exam_id=a.exam_id
                JOIN exams e ON e.id=a.exam_id
                WHERE a.id=? AND a.student_id=? AND c.problem_id=? AND a.status='IN_PROGRESS'
                AND a.coding_expires_at > clock_timestamp()
                AND (e.closes_at IS NULL OR e.closes_at > clock_timestamp())
                """, Integer.class, attempt,user,problem);
        if (marks.isEmpty()) throw new ApiException(HttpStatus.CONFLICT, "This attempt is closed or the problem is unavailable");
        return marks.getFirst();
    }

    @GetMapping("/attempts/{attemptId}/coding/{problemId}")
    @PreAuthorize("hasRole('STUDENT')")
    public com.prepPilot.core.dto.StudentCodingProblemView problem(
            @AuthenticationPrincipal AuthPrincipal user, @PathVariable UUID attemptId,
            @PathVariable UUID problemId) {
        allocation(user.userId(), attemptId, problemId, false);
        return practice.assessmentProblem(problemId);
    }

    @PostMapping("/attempts/{attemptId}/coding/{problemId}/run")
    @PreAuthorize("hasRole('STUDENT')")
    public CodingPracticeService.Result run(@AuthenticationPrincipal AuthPrincipal user, @PathVariable UUID attemptId,
                                            @PathVariable UUID problemId, @Valid @RequestBody Answer answer) {

        allocation(user.userId(), attemptId, problemId, false);
        return practice.gradeAssessment(problemId, answer.sourceCode(), answer.language(), false);
    }

    @PostMapping("/attempts/{attemptId}/coding/{problemId}/submit")
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public ExamResult submit(@AuthenticationPrincipal AuthPrincipal user, @PathVariable UUID attemptId,
                             @PathVariable UUID problemId, @Valid @RequestBody Answer answer) {

        // Serialize submission admission with attempt finalization. Judge time does not penalize the student.
        int marks = allocation(user.userId(), attemptId, problemId, true);
        var result = practice.gradeAssessment(problemId, answer.sourceCode(), answer.language(), true);
        boolean manual = Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT e.assigned_only FROM exams e JOIN exam_attempts a ON a.exam_id=e.id WHERE a.id=?
                """, Boolean.class, attemptId));
        return jdbc.queryForObject("""
                INSERT INTO code_submissions(user_id,problem_id,language,source_code,verdict,tests_passed,tests_total,
                    runtime_ms,compile_output,attempt_id,max_marks) VALUES (?,?,?,?,?,?,?,?,?,?,?)
                RETURNING id,awarded_marks,created_at
                """, (rs,row) -> new ExamResult(rs.getObject(1,UUID.class),result.verdict(),result.testsPassed(),
                        result.testsTotal(),result.runtimeMs(),result.compileOutput(),manual ? null : rs.getBigDecimal(2),marks,answer.language(),rs.getObject(3,java.time.OffsetDateTime.class)),
                user.userId(),problemId,answer.language().name(),answer.sourceCode(),result.verdict(),result.testsPassed(),
                result.testsTotal(),result.runtimeMs(),result.compileOutput(),attemptId,marks);
    }
}

