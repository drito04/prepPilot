package com.prepPilot.core.dto;

import com.prepPilot.core.model.ExamAttemptStatus;

import java.util.UUID;

public record AptitudeExamSummary(UUID id, String title, int durationSeconds, long questionCount, long maxScore,
                                  AttemptSummary attempt, boolean assigned, int codingDurationSeconds,
                                  java.time.Instant scheduledAt, boolean notificationUnread, java.time.Instant closesAt) {
    public record AttemptSummary(UUID id, ExamAttemptStatus status, java.math.BigDecimal score) {}
}

