package com.prepPilot.core.controller;

import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.Role;
import com.prepPilot.core.security.AuthPrincipal;
import com.prepPilot.core.security.ClerkIdentity;
import com.prepPilot.core.security.JwtAuthFilter;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
public class ClerkSessionController {
    public record SessionResponse(UUID userId, Role role, long exp) {}

    @GetMapping("/api/auth/session")
    public SessionResponse session(@AuthenticationPrincipal AuthPrincipal principal,
            @RequestAttribute(name = JwtAuthFilter.CLERK_SESSION_ATTR, required = false)
            ClerkIdentity.Session clerkSession) {
        if (clerkSession == null) throw new ApiException(HttpStatus.NOT_FOUND, "Clerk is not enabled");
        return new SessionResponse(principal.userId(), principal.role(), clerkSession.expiresAt());
    }
}
