package com.prepPilot.core.controller;

import com.prepPilot.core.security.AuthPrincipal;
import com.prepPilot.core.service.CompanyMatchingService;
import com.prepPilot.core.service.CompanyMatchingService.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequiredArgsConstructor
public class CompanyMatchingController {
    private final CompanyMatchingService service;

    @PostMapping("/api/me/company-matches")
    @PreAuthorize("hasRole('STUDENT')")
    public Map<String,Object> matches(@AuthenticationPrincipal AuthPrincipal principal) {
        return service.recommend(principal.userId());
    }

    @GetMapping("/api/admin/company-jobs")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Job> jobs() { return service.jobs(false); }

    @PostMapping("/api/admin/company-jobs")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    public Job create(@Valid @RequestBody JobInput input) { return service.save(UUID.randomUUID(),input,true); }

    @PutMapping("/api/admin/company-jobs/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public Job update(@PathVariable UUID id,@Valid @RequestBody JobInput input) { return service.save(id,input,false); }

    @DeleteMapping("/api/admin/company-jobs/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(@PathVariable UUID id) { service.delete(id); }
}
