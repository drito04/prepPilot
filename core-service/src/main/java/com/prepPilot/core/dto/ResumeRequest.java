package com.prepPilot.core.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

public record ResumeRequest(
    @Valid @NotNull ResumeData resumeData
) {}
