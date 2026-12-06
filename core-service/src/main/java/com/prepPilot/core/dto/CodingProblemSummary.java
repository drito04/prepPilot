package com.prepPilot.core.dto;

import com.prepPilot.core.model.Difficulty;
import com.prepPilot.core.model.ProblemVisibility;
import java.util.UUID;

public record CodingProblemSummary(UUID id, String title, UUID topicId, String topic, Difficulty difficulty,
                                   boolean active, ProblemVisibility visibility, Boolean solved) {
    public CodingProblemSummary(UUID id, String title, UUID topicId, String topic, Difficulty difficulty,
                                boolean active, ProblemVisibility visibility) {
        this(id, title, topicId, topic, difficulty, active, visibility, null);
    }

    public CodingProblemSummary withSolved(boolean solved) {
        return new CodingProblemSummary(id, title, topicId, topic, difficulty, active, visibility, solved);
    }
}

