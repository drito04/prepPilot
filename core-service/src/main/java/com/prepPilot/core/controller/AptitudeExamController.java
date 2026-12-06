package com.prepPilot.core.controller;

import com.prepPilot.core.dto.AptitudeAttemptResponse;
import com.prepPilot.core.dto.AptitudeExamSummary;
import com.prepPilot.core.dto.AptitudeQuestionAction;
import com.prepPilot.core.dto.AptitudePracticeQuestion;
import com.prepPilot.core.dto.CreateAptitudePracticeRequest;
import com.prepPilot.core.security.AuthPrincipal;
import com.prepPilot.core.service.AptitudeExamService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/aptitude")
@RequiredArgsConstructor
@PreAuthorize("hasRole('STUDENT')")
@Tag(name = "Aptitude exams", description = "STUDENT role only")
public class AptitudeExamController {
    private final AptitudeExamService aptitudeExams;

    @GetMapping("/exams")
    public List<AptitudeExamSummary> listPublished(@AuthenticationPrincipal AuthPrincipal principal) {
        return aptitudeExams.listPublished(principal.userId());
    }

    @GetMapping("/assigned/unread")
    public long unread(@AuthenticationPrincipal AuthPrincipal principal) {
        return aptitudeExams.unreadAssignments(principal.userId());
    }

    @PutMapping("/assigned/{examId}/read")
    @org.springframework.web.bind.annotation.ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void markRead(@PathVariable UUID examId, @AuthenticationPrincipal AuthPrincipal principal) {
        aptitudeExams.acknowledgeAssignment(principal.userId(), examId);
    }

    @PostMapping("/exams/{examId}/attempts")
    public AptitudeAttemptResponse startOrResume(@PathVariable UUID examId,
                                                 @AuthenticationPrincipal AuthPrincipal principal) {
        return aptitudeExams.startOrResume(examId, principal.userId());
    }

    @GetMapping("/practice/questions")
    public List<AptitudePracticeQuestion> practiceQuestions() {
        return aptitudeExams.practiceCatalog();
    }

    @PostMapping("/practice/attempts")
    public AptitudeAttemptResponse createPractice(@Valid @RequestBody CreateAptitudePracticeRequest request,
                                                  @AuthenticationPrincipal AuthPrincipal principal) {
        return aptitudeExams.createPractice(request, principal.userId());
    }

    @GetMapping("/attempts/{attemptId}")
    public AptitudeAttemptResponse getAttempt(@PathVariable UUID attemptId,
                                               @AuthenticationPrincipal AuthPrincipal principal) {
        return aptitudeExams.getAttempt(attemptId, principal.userId());
    }

    @PutMapping("/attempts/{attemptId}/questions/{questionId}")
    public AptitudeAttemptResponse updateQuestion(@PathVariable UUID attemptId, @PathVariable UUID questionId,
                                                   @Valid @RequestBody AptitudeQuestionAction request,
                                                   @AuthenticationPrincipal AuthPrincipal principal) {
        return aptitudeExams.updateQuestion(attemptId, principal.userId(), questionId, request);
    }

    @PostMapping("/attempts/{attemptId}/start-coding")
    public AptitudeAttemptResponse startCoding(@PathVariable UUID attemptId,
                                              @AuthenticationPrincipal AuthPrincipal principal) {
        return aptitudeExams.startCoding(attemptId, principal.userId());
    }

    @PostMapping("/attempts/{attemptId}/finish-coding")
    public AptitudeAttemptResponse finishCoding(@PathVariable UUID attemptId,
                                               @AuthenticationPrincipal AuthPrincipal principal) {
        return aptitudeExams.finishCoding(attemptId, principal.userId());
    }

    @PostMapping("/attempts/{attemptId}/submit")
    public AptitudeAttemptResponse submit(@PathVariable UUID attemptId,
                                           @AuthenticationPrincipal AuthPrincipal principal) {
        return aptitudeExams.submit(attemptId, principal.userId());
    }
}

