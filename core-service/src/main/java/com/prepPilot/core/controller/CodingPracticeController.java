package com.prepPilot.core.controller;

import com.prepPilot.core.model.CodeLanguage;
import com.prepPilot.core.dto.StudentCodingProblemView;
import com.prepPilot.core.security.AuthPrincipal;
import com.prepPilot.core.service.CodingPracticeService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@PreAuthorize("hasRole('STUDENT')")
public class CodingPracticeController {
    private final CodingPracticeService practice;
    public record Attempt(@NotNull UUID problemId, @NotBlank @Size(max = 65536) String sourceCode, CodeLanguage language) {
        public Attempt { if (language == null) language = CodeLanguage.PYTHON; }
    }

    @GetMapping("/coding-problems/{id}")
    public StudentCodingProblemView problem(@PathVariable UUID id) {
        return practice.problem(id);
    }

    @PostMapping("/coding/run")
    public CodingPracticeService.Result run(@Valid @RequestBody Attempt attempt) {
        return practice.grade(attempt.problemId(), attempt.sourceCode(), attempt.language(), false);
    }

    @PostMapping("/coding/submit")
    public CodingPracticeService.Submission submit(@AuthenticationPrincipal AuthPrincipal user, @Valid @RequestBody Attempt attempt) {
        return practice.submit(user.userId(), attempt.problemId(), attempt.sourceCode(), attempt.language());
    }

    @GetMapping("/submissions")
    public List<CodingPracticeService.Submission> history(@AuthenticationPrincipal AuthPrincipal user, @RequestParam UUID problemId) {
        return practice.history(user.userId(), problemId);
    }
}
