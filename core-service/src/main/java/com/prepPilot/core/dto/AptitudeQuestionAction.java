package com.prepPilot.core.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record AptitudeQuestionAction(@NotNull Action action, UUID optionId, @Size(max=500) String answerText) {
    public enum Action {
        VISIT, SAVE, CLEAR, MARK_FOR_REVIEW, UNMARK_FOR_REVIEW
    }
}

