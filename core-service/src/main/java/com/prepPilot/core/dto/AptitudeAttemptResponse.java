package com.prepPilot.core.dto;

import com.prepPilot.core.model.ExamAttemptStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AptitudeAttemptResponse(UUID attemptId, UUID examId, ExamAttemptStatus status,
                                      Instant startedAt, Instant expiresAt, Instant serverTime,
                                      List<StudentQuestionView> questions, String candidateName,
                                      long remainingSeconds, List<AptitudeQuestionProgress> progress,
                                      Instant finalizedAt, java.math.BigDecimal score, long maxScore, long codingMax,
                                      ExamType examType, Phase phase, int codingDurationSeconds, boolean assigned) {
    public enum Phase {
        APTITUDE, CODING_READY, CODING, FINISHED
    }

    public enum ExamType {
        TEST, PRACTICE
    }
}

