package com.prepPilot.core.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record CreateAptitudePracticeRequest(
        @NotNull @Size(min = 1, max = 250) List<@NotNull UUID> questionIds,
        @NotNull @Min(1) @Max(180) Integer durationMinutes) {}
