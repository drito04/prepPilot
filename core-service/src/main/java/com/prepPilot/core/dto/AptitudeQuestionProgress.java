package com.prepPilot.core.dto;

import java.util.UUID;

public record AptitudeQuestionProgress(int number, UUID questionId, Status status,
                                       UUID selectedOptionId, String answerText, boolean markedForReview) {
    public enum Status {
        UNSEEN, UNANSWERED, ANSWERED, MARKED_FOR_REVIEW
    }
}

