package com.prepPilot.core.service;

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
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CodingPracticeService {
    private final CodingProblemRepository problems;
    private final PistonRunner runner;
    private final JdbcTemplate jdbc;
    private final Semaphore slots = new Semaphore(4);

    public record Sample(int sortOrder, String verdict, String output) {}
    public record Result(String verdict, int testsPassed, int testsTotal, List<Sample> samples) {}
    public record Submission(UUID id, String verdict, int testsPassed, int testsTotal, OffsetDateTime createdAt) {}

    private CodingProblem active(UUID id) {
        return problems.findWithTestCasesById(id).filter(CodingProblem::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Coding problem not found"));
    }

    public StudentCodingProblemView problem(UUID id) { return StudentCodingProblemView.from(active(id)); }

    public Result grade(UUID id, String source, boolean submit) {
        if (source.getBytes(StandardCharsets.UTF_8).length > 65536) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Source exceeds 64 KiB");
        }
        var problem = active(id);
        if (!slots.tryAcquire()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "All runners are busy. Please retry.");
        }
        try {
            var samples = new ArrayList<Sample>();
            int passed = 0, total = 0;
            String overall = "ACCEPTED";
            for (var test : problem.getTestCases()) {
                if (test.isHidden() && !submit) continue;
                var stage = runner.run(source, test.getInputData(), problem.getTimeLimitMs(), problem.getMemoryLimitMb());
                String verdict = verdict(stage, test.getExpectedOutput());
                total++;
                if ("ACCEPTED".equals(verdict)) passed++;
                else if ("ACCEPTED".equals(overall)) overall = verdict;
                if (!test.isHidden()) samples.add(new Sample(test.getSortOrder(), verdict, stage.stdout()));
            }
            if (total == 0) throw new ApiException(HttpStatus.CONFLICT, "No test cases available");
            return new Result(overall, passed, total, samples);
        } finally {
            slots.release();
        }
    }

    static String verdict(PistonRunner.Stage stage, String expected) {
        if ("TO".equals(stage.status())) return "TIME_LIMIT_EXCEEDED";
        if (stage.status() != null || stage.signal() != null || !Integer.valueOf(0).equals(stage.code())) return "RUNTIME_ERROR";
        return normalize(expected).equals(normalize(stage.stdout())) ? "ACCEPTED" : "WRONG_ANSWER";
    }

    private static String normalize(String output) {
        return output.lines().map(String::stripTrailing).collect(Collectors.joining("\n")).stripTrailing();
    }

    public Submission submit(UUID user, UUID problem, String source) {
        var result = grade(problem, source, true);
        return jdbc.queryForObject("""
                INSERT INTO code_submissions(user_id, problem_id, language, source_code, verdict, tests_passed, tests_total)
                VALUES (?, ?, 'PYTHON', ?, ?, ?, ?) RETURNING id, verdict, tests_passed, tests_total, created_at
                """, CodingPracticeService::submission, user, problem, source, result.verdict(), result.testsPassed(), result.testsTotal());
    }

    public List<Submission> history(UUID user, UUID problem) {
        return jdbc.query("""
                SELECT id, verdict, tests_passed, tests_total, created_at FROM code_submissions
                WHERE user_id = ? AND problem_id = ? ORDER BY created_at DESC, id DESC LIMIT 100
                """, CodingPracticeService::submission, user, problem);
    }

    private static Submission submission(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
        return new Submission(rs.getObject("id", UUID.class), rs.getString("verdict"), rs.getInt("tests_passed"),
                rs.getInt("tests_total"), rs.getObject("created_at", OffsetDateTime.class));
    }
}
