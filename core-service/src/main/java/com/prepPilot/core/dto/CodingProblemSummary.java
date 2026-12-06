package com.prepPilot.core.dto;

import com.prepPilot.core.model.Difficulty;
import com.prepPilot.core.model.ProblemVisibility;
import java.util.UUID;
import java.util.List;

public record CodingProblemSummary(UUID id, String title, UUID topicId, String topic, Difficulty difficulty,
                                   boolean active, ProblemVisibility visibility, Boolean solved, List<String> tags) {
    public CodingProblemSummary(UUID id, String title, UUID topicId, String topic, Difficulty difficulty,
                                boolean active, ProblemVisibility visibility, String statement) {
        this(id, title, topicId, topic, difficulty, active, visibility, null, CodingTags.from(topic, title, statement));
    }

    public CodingProblemSummary withSolved(boolean solved) {
        return new CodingProblemSummary(id, title, topicId, topic, difficulty, active, visibility, solved, tags);
    }
}

