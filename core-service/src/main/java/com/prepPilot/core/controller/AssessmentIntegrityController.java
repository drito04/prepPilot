package com.prepPilot.core.controller;

import com.prepPilot.core.security.AuthPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/attempts")
@PreAuthorize("hasRole('STUDENT')")
@RequiredArgsConstructor
public class AssessmentIntegrityController {
    private final JdbcTemplate jdbc;

    public record ActiveAssessment(UUID attemptId) {}

    @GetMapping("/active-assessment")
    public ActiveAssessment activeAssessment(@AuthenticationPrincipal AuthPrincipal student) {
        UUID id = jdbc.query("""
                SELECT a.id FROM exam_attempts a JOIN exams e ON e.id=a.exam_id
                WHERE a.student_id=? AND e.assigned_only AND a.status='IN_PROGRESS'
                    AND (e.closes_at IS NULL OR e.closes_at > now())
                    AND (a.coding_expires_at IS NULL OR a.coding_expires_at > now())
                    AND (a.expires_at > now() OR EXISTS (
                        SELECT 1 FROM exam_coding_problems p WHERE p.exam_id=e.id))
                ORDER BY a.started_at DESC, a.id LIMIT 1
                """, (r,i) -> r.getObject(1,UUID.class),student.userId()).stream().findFirst().orElse(null);
        return new ActiveAssessment(id);
    }

    @PutMapping("/{id}/tab-switches/{eventId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void recordTabSwitch(@PathVariable UUID id, @PathVariable UUID eventId,
                                @AuthenticationPrincipal AuthPrincipal student) {
        jdbc.update("""
                INSERT INTO assessment_tab_switches(attempt_id,event_id,section)
                SELECT a.id,?,CASE WHEN a.aptitude_finished_at IS NULL THEN 'APTITUDE' ELSE 'CODING' END
                FROM exam_attempts a JOIN exams e ON e.id=a.exam_id
                WHERE a.id=? AND a.student_id=? AND e.assigned_only AND a.status='IN_PROGRESS'
                    AND (e.closes_at IS NULL OR e.closes_at > now())
                    AND CASE WHEN a.aptitude_finished_at IS NULL THEN a.expires_at > now()
                             ELSE a.coding_expires_at IS NULL OR a.coding_expires_at > now() END
                FOR UPDATE OF a
                ON CONFLICT DO NOTHING
                """,eventId,id,student.userId());
    }
}
