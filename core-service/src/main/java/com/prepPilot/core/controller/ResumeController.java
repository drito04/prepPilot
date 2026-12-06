package com.prepPilot.core.controller;

import com.prepPilot.core.dto.ResumeRequest;
import com.prepPilot.core.dto.ResumeResponse;
import com.prepPilot.core.security.AuthPrincipal;
import com.prepPilot.core.service.ResumeService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/me/resume")
@RequiredArgsConstructor
@PreAuthorize("hasRole('STUDENT')")
@Tag(name = "Student Resume", description = "STUDENT role only")
public class ResumeController {

    private final ResumeService resumeService;

    @Operation(summary = "Get my saved resume")
    @GetMapping
    public ResumeResponse get(
            @AuthenticationPrincipal AuthPrincipal principal) {

        return resumeService.get(principal.userId());
    }

    @Operation(summary = "Create or update my resume")
    @PutMapping
    public ResumeResponse update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody ResumeRequest request) {

        return resumeService.update(
                principal.userId(),
                request
        );
    }

    @Operation(summary = "Delete my resume")
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @AuthenticationPrincipal AuthPrincipal principal) {

        resumeService.delete(principal.userId());
    }
}
