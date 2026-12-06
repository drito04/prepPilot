package com.prepPilot.core.dto;

import com.prepPilot.core.model.Resume;
import java.time.Instant;
import java.util.Map;

public record ResumeResponse(
    boolean exists,
    Map<String, Object> resumeData,
    int version,
    Instant createdAt,
    Instant updatedAt
) {
    public static ResumeResponse from(Resume resume) {
        return new ResumeResponse(
            true,
            resume.getResumeData(),
            resume.getVersion(),
            resume.getCreatedAt(),
            resume.getUpdatedAt()
        );
    }

    public static ResumeResponse empty() {
        return new ResumeResponse(
            false,
            Map.of(),
            0,
            null,
            null
        );
    }
}
