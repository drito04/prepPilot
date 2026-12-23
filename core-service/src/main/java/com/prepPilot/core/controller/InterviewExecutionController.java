package com.prepPilot.core.controller;

import com.prepPilot.core.model.CodeLanguage;
import com.prepPilot.core.security.AuthPrincipal;
import com.prepPilot.core.service.InterviewExecutionService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/interviews")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('STUDENT','INTERVIEWER','ADMIN')")
public class InterviewExecutionController {
    private final InterviewExecutionService service;
    public record RunRequest(@NotNull CodeLanguage language, @NotBlank @Size(max=65536) String sourceCode,
                             @NotNull @Size(max=65536) String stdin) {}
    @PostMapping("/{id}/run")
    public InterviewExecutionService.Result run(@PathVariable UUID id,
            @AuthenticationPrincipal AuthPrincipal principal, @Valid @RequestBody RunRequest request) {
        return service.run(id, principal.userId(), request.language(), request.sourceCode(), request.stdin());
    }
}
