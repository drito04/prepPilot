package com.prepPilot.core.controller;

import com.prepPilot.core.dto.CodingProblemSummary;
import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.*;
import com.prepPilot.core.repository.CodingProblemRepository;
import com.prepPilot.core.repository.TopicRepository;
import com.prepPilot.core.security.AuthPrincipal;
import com.prepPilot.core.service.CodingPracticeService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CodingProblemBankController {
    private final CodingProblemRepository problems;
    private final TopicRepository topics;
    private final CodingPracticeService practice;

    public record Case(@NotNull String input, @NotNull String expectedOutput, @NotNull Boolean hidden) {}
    public record Form(@NotNull UUID topicId, @NotBlank @Size(max=200) String title, @NotBlank String statement,
                       String constraints, @NotNull Difficulty difficulty, @Min(100) @Max(10000) int timeLimitMs,
                       @Min(16) @Max(512) int memoryLimitMb, @NotNull Boolean active, ProblemVisibility visibility,
                       @NotNull List<@NotNull @Valid Case> cases) {}
    public record TopicOption(UUID id, String name) {}

    @GetMapping("/coding-problems")
    @PreAuthorize("hasRole('STUDENT')")
    public List<CodingProblemSummary> practiceList(@AuthenticationPrincipal AuthPrincipal user,
                                                   @RequestParam(required=false) UUID topicId,
                                                   @RequestParam(required=false) Difficulty difficulty) {
        var solved = practice.solvedProblemIds(user.userId());
        return problems.summaries(false, topicId, difficulty).stream()
                .map(problem -> problem.withSolved(solved.contains(problem.id())))
                .toList();
    }

    @GetMapping("/admin/coding-problems")
    public List<CodingProblemSummary> adminList() {
        return problems.summaries(true, null, null);
    }

    @GetMapping("/admin/coding-problems/topics")
    public List<TopicOption> codingTopics() {
        return topics.findAllByCategoryOrderByNameAsc(TopicCategory.CODING).stream()
                .map(t -> new TopicOption(t.getId(), t.getName())).toList();
    }

    private CodingProblem find(UUID id) {
        return problems.findWithTestCasesById(id).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "Coding problem not found"));
    }

    @GetMapping("/admin/coding-problems/{id}")
    public Form detail(@PathVariable UUID id) {
        var p = find(id);
        return new Form(p.getTopicId(), p.getTitle(), p.getStatement(), p.getConstraintsText(),
                p.getDifficulty(), p.getTimeLimitMs(), p.getMemoryLimitMb(), p.isActive(), p.getVisibility(),
                p.getTestCases().stream().map(t -> new Case(t.getInputData(), t.getExpectedOutput(), t.isHidden())).toList());
    }

    @PostMapping("/admin/coding-problems")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public UUID create(@Valid @RequestBody Form form, @AuthenticationPrincipal AuthPrincipal principal) {
        var problem = new CodingProblem();
        problem.setCreatedBy(principal.userId());
        apply(problem, form);
        return problems.save(problem).getId();
    }

    @PutMapping("/admin/coding-problems/{id}")
    @Transactional
    public UUID update(@PathVariable UUID id, @Valid @RequestBody Form form) {
        var problem = find(id);
        problem.getTestCases().clear();
        problems.flush();
        apply(problem, form);
        return id;
    }

    private void apply(CodingProblem p, Form form) {
        if (topics.findById(form.topicId()).filter(t -> t.getCategory() == TopicCategory.CODING).isEmpty())
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose a coding topic");
        if (form.active() && (form.cases().stream().noneMatch(Case::hidden)
                || form.cases().stream().allMatch(Case::hidden)))
            throw new ApiException(HttpStatus.BAD_REQUEST, "An active problem needs a visible sample and a hidden test");
        p.setTopicId(form.topicId());
        p.setTitle(form.title().strip());
        p.setStatement(form.statement());
        p.setConstraintsText(form.constraints());
        p.setDifficulty(form.difficulty());
        p.setTimeLimitMs(form.timeLimitMs());
        p.setMemoryLimitMb(form.memoryLimitMb());
        p.setActive(form.active());
        // Old clients retain the current setting; new entities default to BOTH.
        if (form.visibility() != null) p.setVisibility(form.visibility());
        int order = 0;
        for (Case item : form.cases()) {
            if (item.input().getBytes(StandardCharsets.UTF_8).length > 65536 ||
                    item.expectedOutput().getBytes(StandardCharsets.UTF_8).length > 65536)
                throw new ApiException(HttpStatus.BAD_REQUEST, "Test input and output must each fit within 64 KiB");
            var test = new TestCase();
            test.setSortOrder(++order);
            test.setInputData(item.input());
            test.setExpectedOutput(item.expectedOutput());
            test.setHidden(item.hidden());
            p.addTestCase(test);
        }
    }
}

