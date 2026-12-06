package com.prepPilot.core.service;

import com.prepPilot.core.model.CodeLanguage;
import com.prepPilot.core.dto.StudentCodingProblemView;
import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.CodingProblem;
import com.prepPilot.core.repository.CodingProblemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CodingPracticeService {
    private static final tools.jackson.databind.ObjectMapper JSON = new tools.jackson.databind.ObjectMapper();
    private final CodingProblemRepository problems;
    private final PistonRunner runner;
    private final JdbcTemplate jdbc;
    private final Semaphore slots = new Semaphore(4);

    public record Sample(int sortOrder, String verdict, String output) {}
    public record Result(String verdict, int testsPassed, int testsTotal, List<Sample> samples, Integer runtimeMs, String compileOutput) {}
    public record Submission(UUID id, String verdict, int testsPassed, int testsTotal, OffsetDateTime createdAt, CodeLanguage language, Integer runtimeMs, String compileOutput) {}

    private CodingProblem active(UUID id, boolean assessment) {
        return problems.findWithTestCasesById(id).filter(CodingProblem::isActive)
                .filter(p -> assessment
                        ? p.getVisibility() != com.prepPilot.core.model.ProblemVisibility.PRACTICE
                        : p.getVisibility() != com.prepPilot.core.model.ProblemVisibility.ASSESSMENT_ONLY)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Coding problem not found"));
    }

    public StudentCodingProblemView problem(UUID id) {
        var problem = active(id, false);
        if (problem.getTestCases().isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Coding problem not found");
        }
        return StudentCodingProblemView.from(problem);
    }

    // Call only after the controller verifies ownership, allocation and attempt status.
    public StudentCodingProblemView assessmentProblem(UUID id) {
        return StudentCodingProblemView.from(active(id, true));
    }

    public Result gradeAssessment(UUID id, String source, CodeLanguage language, boolean submit) {
        return grade(id, source, language, submit, true);
    }

    public Result grade(UUID id, String source, CodeLanguage language, boolean submit) {
        return grade(id, source, language, submit, false);
    }

    private Result grade(UUID id, String source, CodeLanguage language, boolean submit, boolean assessment) {
        if (source.getBytes(StandardCharsets.UTF_8).length > 65536) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Source exceeds 64 KiB");
        }
        var problem = active(id, assessment);
        if (problem.getTestCases().isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "Judging is not available until test cases are added");
        }
        if (!slots.tryAcquire()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "All runners are busy. Please retry.");
        }
        try {
            var samples = new ArrayList<Sample>();
            int passed = 0, total = 0;
            Integer runtimeMs = null;
            String overall = "ACCEPTED";
            for (var test : problem.getTestCases()) {
                if (test.isHidden() && !submit) continue;
                var stage = runner.run(language, source, test.getInputData(), problem.getTimeLimitMs(), problem.getMemoryLimitMb());
                if ("COMPILE_ERROR".equals(stage.status())) {
                    int count = (int) problem.getTestCases().stream().filter(t -> submit || !t.isHidden()).count();
                    String diagnostic = stage.stderr() == null ? "" : stage.stderr();
                    return new Result("COMPILE_ERROR", 0, count, List.of(), null,
                            diagnostic.substring(0, Math.min(4096, diagnostic.length())));
                }
                if (stage.wall_time() != null) runtimeMs = runtimeMs == null ? stage.wall_time() : Math.max(runtimeMs, stage.wall_time());
                String verdict = verdict(stage, test.getExpectedOutput());
                if (problem.isJsonIo() && "WRONG_ANSWER".equals(verdict)
                        && matchJson(test.getExpectedOutput(), stage.stdout())) verdict = "ACCEPTED";
                total++;
                if ("ACCEPTED".equals(verdict)) passed++;
                else if ("ACCEPTED".equals(overall)) overall = verdict;
                if (!test.isHidden()) samples.add(new Sample(test.getSortOrder(), verdict, stage.stdout()));
            }
            if (total == 0) throw new ApiException(HttpStatus.CONFLICT, "No test cases available");
            return new Result(overall, passed, total, samples, runtimeMs, null);
        } finally {
            slots.release();
        }
    }

    static String verdict(PistonRunner.Stage stage, String expected) {
        if ("TO".equals(stage.status())) return "TIME_LIMIT_EXCEEDED";
        if (stage.status() != null || stage.signal() != null || !Integer.valueOf(0).equals(stage.code())) return "RUNTIME_ERROR";
        return normalize(expected).equals(normalize(stage.stdout())) ? "ACCEPTED" : "WRONG_ANSWER";
    }

    private static boolean matchJson(String expected, String actual) {
        try {
            return JSON.readTree(expected).equals(JSON.readTree(actual));
        } catch (tools.jackson.core.JacksonException ex) {
            return false;
        }
    }

    private static String normalize(String output) {
        return output.lines().map(String::stripTrailing).collect(Collectors.joining("\n")).stripTrailing();
    }

    public Submission submit(UUID user, UUID problem, String source, CodeLanguage language) {
        var result = grade(problem, source, language, true);
        return jdbc.queryForObject("""
                INSERT INTO code_submissions(user_id, problem_id, language, source_code, verdict, tests_passed, tests_total, runtime_ms, compile_output)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id, verdict, tests_passed, tests_total, created_at, language, runtime_ms, compile_output
                """, CodingPracticeService::submission, user, problem, language.name(), source, result.verdict(), result.testsPassed(), result.testsTotal(), result.runtimeMs(), result.compileOutput());
    }

    public List<Submission> history(UUID user, UUID problem) {
        active(problem, false);
        return jdbc.query("""
                SELECT id, verdict, tests_passed, tests_total, created_at, language, runtime_ms, compile_output FROM code_submissions
                WHERE user_id = ? AND problem_id = ? AND attempt_id IS NULL ORDER BY created_at DESC, id DESC LIMIT 100
                """, CodingPracticeService::submission, user, problem);
    }

    public Set<UUID> solvedProblemIds(UUID user) {
        return Set.copyOf(jdbc.queryForList("""
                SELECT DISTINCT problem_id FROM code_submissions
                WHERE user_id = ? AND attempt_id IS NULL AND verdict = 'ACCEPTED'
                """, UUID.class, user));
    }

    private static Submission submission(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
        return new Submission(rs.getObject("id", UUID.class), rs.getString("verdict"), rs.getInt("tests_passed"),
                rs.getInt("tests_total"), rs.getObject("created_at", OffsetDateTime.class), CodeLanguage.valueOf(rs.getString("language")),
                rs.getObject("runtime_ms", Integer.class), rs.getString("compile_output"));
    }
}
