package com.prepPilot.core.dto;

import java.util.List;
import java.util.UUID;

public record AptitudePracticeQuestion(UUID id, String topic, String difficulty,
                                       List<String> companies) {}

