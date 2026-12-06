package com.prepPilot.core.security;

import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.User;
import com.prepPilot.core.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class ClerkAccounts {
    private final ClerkIdentity clerk;
    private final UserRepository users;
    private final JdbcTemplate jdbc;

    @Transactional
    public AuthPrincipal resolve(String clerkId, boolean refreshProfile) {
        Optional<User> existing = users.findByClerkUserId(clerkId);
        if (existing.isPresent()) requireEnabled(existing.get());
        if (!refreshProfile) {
            return existing.map(ClerkAccounts::principal)
                    .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Open your PrepPilot account first"));
        }

        ClerkIdentity.Profile profile = clerk.profile(clerkId);
        String email = profile.email().toLowerCase(Locale.ROOT);
        if (existing.isEmpty()) {
            // Concurrent sign-ins are idempotent. A matching email never links a legacy account.
            jdbc.update("""
                    INSERT INTO app_users (clerk_user_id, email, full_name, role, email_verified)
                    VALUES (?, ?, ?, 'STUDENT', TRUE)
                    ON CONFLICT DO NOTHING
                    """, clerkId, email, profile.fullName());
            existing = users.findByClerkUserId(clerkId);
        }
        User user = existing.orElseThrow(() -> new ApiException(HttpStatus.CONFLICT,
                "An existing PrepPilot account uses this email. Ask an administrator to link your Clerk account."));
        requireEnabled(user);
        if (!email.equals(user.getEmail()) || !profile.fullName().equals(user.getFullName()) || !user.isEmailVerified()) {
            user.setEmail(email);
            user.setFullName(profile.fullName());
            user.setEmailVerified(true);
            try {
                users.saveAndFlush(user);
            } catch (DataIntegrityViolationException e) {
                throw new ApiException(HttpStatus.CONFLICT, "This Clerk email belongs to another PrepPilot account");
            }
        }
        return principal(user);
    }

    private static void requireEnabled(User user) {
        if (!user.isEnabled()) throw new ApiException(HttpStatus.FORBIDDEN, "This PrepPilot account is disabled");
    }

    private static AuthPrincipal principal(User user) {
        return new AuthPrincipal(user.getId(), user.getRole());
    }
}
