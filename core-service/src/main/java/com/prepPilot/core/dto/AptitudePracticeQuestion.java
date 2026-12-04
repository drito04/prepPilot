package com.prepPilot.core.dto;

import java.util.List;
import java.util.UUID;

public record AptitudePracticeQuestion(UUID id, String topic, String difficulty,
                                       String statement, List<String> companies) {}
