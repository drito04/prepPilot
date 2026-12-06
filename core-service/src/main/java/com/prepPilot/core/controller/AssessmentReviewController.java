package com.prepPilot.core.controller;

import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.security.AuthPrincipal;
import com.prepPilot.core.service.AptitudeExamService;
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
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/assessment-reviews")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AssessmentReviewController {
    private final JdbcTemplate jdbc;
    private final AptitudeExamService aptitude;

    public record Summary(UUID id, String exam, String student, boolean released) {}
    public record AptitudeAnswer(String question, String answer, String expected) {}
    public record Submission(String language, String sourceCode, String verdict, int passed, int total, OffsetDateTime submittedAt) {}
    public record Example(String input, String expectedOutput, boolean hidden) {}
    public record Problem(UUID id, String title, String statement, int maxMarks, BigDecimal marks, String feedback,
                          List<Submission> submissions, List<Example> examples) {}
    public record TabSwitch(String section, OffsetDateTime recordedAt) {}
    public record Review(List<AptitudeAnswer> aptitude, List<Problem> coding, BigDecimal aptitudeMarks,
                         BigDecimal total, boolean released, List<TabSwitch> tabSwitches, BigDecimal deduction) {}
    public record Grade(@NotNull UUID problemId,
                        @NotNull @DecimalMin("0") @Digits(integer=4,fraction=2) BigDecimal marks,
                        @Size(max=2000) String feedback) {}
    public record Release(@NotNull @Size(max=25) List<@NotNull @Valid Grade> grades,
                          @DecimalMin("0") @Digits(integer=6,fraction=2) BigDecimal deduction) {}
    private record Attempt(UUID examId, UUID studentId, String status, BigDecimal score, boolean released, BigDecimal deduction) {}

    @GetMapping
    public List<Summary> list() {
        return jdbc.query("""
                SELECT a.id,e.title,u.full_name,a.marks_released_at IS NOT NULL
                FROM exam_attempts a JOIN exams e ON e.id=a.exam_id JOIN app_users u ON u.id=a.student_id
                WHERE e.assigned_only AND (a.status <> 'IN_PROGRESS'
                    OR e.closes_at <= now() OR a.coding_expires_at <= now())
                ORDER BY a.marks_released_at NULLS FIRST,a.started_at DESC,a.id
                """, (r,i) -> new Summary(r.getObject(1,UUID.class),r.getString(2),r.getString(3),r.getBoolean(4)));
    }

    @GetMapping("/{id}")
    @Transactional
    public Review detail(@PathVariable UUID id) {
        Attempt attempt = attempt(id);
        if (attempt.status().equals("IN_PROGRESS")) {
            aptitude.getAttempt(id, attempt.studentId());
            attempt = attempt(id);
        }
        requireFinished(attempt);
        List<AptitudeAnswer> answers = jdbc.query("""
                SELECT q.statement,coalesce(a.answer_text,selected.body),coalesce(q.correct_text,correct.body)
                FROM exam_questions eq JOIN questions q ON q.id=eq.question_id
                LEFT JOIN attempt_answers a ON a.question_id=q.id AND a.attempt_id=?
                LEFT JOIN question_options selected ON selected.id=a.selected_option_id
                LEFT JOIN question_options correct ON correct.question_id=q.id AND correct.is_correct
                WHERE eq.exam_id=? ORDER BY eq.sort_order
                """, (r,i) -> new AptitudeAnswer(r.getString(1),r.getString(2),r.getString(3)),id,attempt.examId());
        List<Problem> coding = jdbc.query("""
                SELECT p.id,p.title,p.statement,c.max_marks,review.marks,review.feedback
                FROM exam_coding_problems c JOIN coding_problems p ON p.id=c.problem_id
                LEFT JOIN assessment_coding_reviews review ON review.problem_id=p.id AND review.attempt_id=?
                WHERE c.exam_id=? ORDER BY p.title,p.id
                """, (r,i) -> {
            UUID problemId = r.getObject(1,UUID.class);
            return new Problem(problemId,r.getString(2),r.getString(3),r.getInt(4),r.getBigDecimal(5),r.getString(6),
                    submissions(id,problemId),examples(problemId));
        },id,attempt.examId());
        List<TabSwitch> tabSwitches = jdbc.query("""
                SELECT section,recorded_at FROM assessment_tab_switches
                WHERE attempt_id=? ORDER BY recorded_at,event_id
                """, (r,i) -> new TabSwitch(r.getString(1),r.getObject(2,OffsetDateTime.class)),id);
        return new Review(answers,coding,aptitudeMarks(id,attempt),attempt.released()?attempt.score():null,
                attempt.released(),tabSwitches,attempt.deduction());
    }

    @PutMapping("/{id}/release")
    @Transactional
    public BigDecimal release(@PathVariable UUID id, @Valid @RequestBody Release request,
                              @AuthenticationPrincipal AuthPrincipal admin) {
        Attempt attempt = attempt(id);
        requireFinished(attempt);
        if (attempt.released()) throw new ApiException(HttpStatus.CONFLICT,"Marks have already been released");
        Map<UUID,Integer> maximums = new HashMap<>();
        jdbc.query("SELECT problem_id,max_marks FROM exam_coding_problems WHERE exam_id=?",
                row -> { maximums.put(row.getObject(1,UUID.class),row.getInt(2)); },attempt.examId());
        var seen = new java.util.HashSet<UUID>();
        BigDecimal total = aptitudeMarks(id,attempt);
        for (Grade grade : request.grades()) {
            Integer limit = maximums.get(grade.problemId());
            if (limit == null || !seen.add(grade.problemId()) || grade.marks().compareTo(BigDecimal.valueOf(limit)) > 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST,"Enter valid marks within each problem's maximum");
            }
            jdbc.update("""
                    INSERT INTO assessment_coding_reviews(attempt_id,problem_id,marks,feedback,reviewed_by)
                    VALUES(?,?,?,?,?)
                    """,id,grade.problemId(),grade.marks(),grade.feedback(),admin.userId());
            total = total.add(grade.marks());
        }
        if (seen.size() != maximums.size()) throw new ApiException(HttpStatus.BAD_REQUEST,"Enter marks for every coding problem");
        BigDecimal deduction = request.deduction() == null ? BigDecimal.ZERO : request.deduction();
        if (deduction.compareTo(total) > 0 || (deduction.signum() > 0 && !Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM assessment_tab_switches WHERE attempt_id=?)", Boolean.class, id)))) {
            throw new ApiException(HttpStatus.BAD_REQUEST,"Enter a deduction within the earned marks for a recorded tab switch");
        }
        total = total.subtract(deduction);
        jdbc.update("UPDATE exam_attempts SET score=?,integrity_deduction=?,marks_released_at=now() WHERE id=?",
                total,deduction,id);
        return total;
    }

    private Attempt attempt(UUID id) {
        return jdbc.query("""
                SELECT a.exam_id,a.student_id,a.status,a.score,a.marks_released_at IS NOT NULL,a.integrity_deduction
                FROM exam_attempts a JOIN exams e ON e.id=a.exam_id
                WHERE a.id=? AND e.assigned_only FOR UPDATE OF a
                """, (r,i) -> new Attempt(r.getObject(1,UUID.class),r.getObject(2,UUID.class),
                r.getString(3),r.getBigDecimal(4),r.getBoolean(5),r.getBigDecimal(6)),id)
                .stream().findFirst().orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,"Assigned attempt not found"));
    }

    private void requireFinished(Attempt attempt) {
        if (attempt.status().equals("IN_PROGRESS")) throw new ApiException(HttpStatus.CONFLICT,"The attempt is still open");
    }

    private BigDecimal aptitudeMarks(UUID id, Attempt attempt) {
        String table = attempt.released() ? "assessment_coding_reviews" : "coding_attempt_best_marks";
        String column = attempt.released() ? "marks" : "awarded_marks";
        var coding = jdbc.queryForObject("SELECT coalesce(sum(" + column + "),0) FROM " + table + " WHERE attempt_id=?",
                BigDecimal.class,id);
        return attempt.score().add(attempt.deduction()).subtract(coding);
    }

    private List<Submission> submissions(UUID attemptId, UUID problemId) {
        return jdbc.query("""
                SELECT language,source_code,verdict,tests_passed,tests_total,created_at
                FROM code_submissions WHERE attempt_id=? AND problem_id=? ORDER BY created_at DESC,id DESC LIMIT 100
                """, (r,i) -> new Submission(r.getString(1),r.getString(2),r.getString(3),r.getInt(4),r.getInt(5),
                r.getObject(6,OffsetDateTime.class)),attemptId,problemId);
    }

    private List<Example> examples(UUID problemId) {
        return jdbc.query("""
                SELECT input_data,expected_output,is_hidden FROM test_cases WHERE problem_id=? ORDER BY sort_order
                """, (r,i) -> new Example(r.getString(1),r.getString(2),r.getBoolean(3)),problemId);
    }
}
