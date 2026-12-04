package com.prepPilot.core.dto;

import com.prepPilot.core.model.Difficulty;
import java.util.UUID;

public record CodingProblemSummary(UUID id, String title, UUID topicId, String topic, Difficulty difficulty, boolean active, com.prepPilot.core.model.ProblemVisibility visibility) {}

