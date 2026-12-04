package com.prepPilot.core.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record AptitudeQuestionAction(@NotNull Action action, UUID optionId) {
    public enum Action {
        VISIT, SAVE, CLEAR, MARK_FOR_REVIEW, UNMARK_FOR_REVIEW
    }
}
