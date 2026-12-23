package com.prepPilot.core.service;

import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.CodeLanguage;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.util.UUID;
import java.util.concurrent.Semaphore;

@Service
@RequiredArgsConstructor
public class InterviewExecutionService {
    private final JdbcTemplate jdbc;
    private final PistonRunner runner;
    private final Semaphore permits = new Semaphore(4);

    public record Result(Integer code, String status, String stdout, String stderr, Integer runtimeMs) {}

    public Result run(UUID sessionId, UUID userId, CodeLanguage language, String source, String stdin) {
        Boolean allowed = jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM interview_sessions s JOIN interview_participants p ON p.session_id=s.id
                JOIN app_users u ON u.id=p.user_id
                WHERE s.id=? AND p.user_id=? AND p.status='ADMITTED' AND p.can_edit AND u.enabled
                AND s.status='LIVE' AND s.ends_at>now() AND s.coding_enabled)
                """, Boolean.class, sessionId, userId);
        if (!Boolean.TRUE.equals(allowed)) throw new ApiException(HttpStatus.FORBIDDEN, "Interview editing permission required");
        if (!permits.tryAcquire()) throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Code runner is busy");
        try {
            var stage = runner.run(language, source, stdin, 3000, 128);
            return new Result(stage.code(), stage.status(), truncate(stage.stdout()), truncate(stage.stderr()), stage.wall_time());
        } finally { permits.release(); }
    }
    private static String truncate(String value) {
        return value == null ? "" : value.substring(0, Math.min(value.length(), 65536));
    }
}
