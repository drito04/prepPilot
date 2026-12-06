package com.prepPilot.core.security;

import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import tools.jackson.databind.json.JsonMapper;

import java.security.KeyPair;
import java.time.Instant;
import java.util.Date;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ClerkIdentityTest {
    private static final String ISSUER = "https://example.clerk.accounts.dev";
    private static final String ORIGIN = "http://localhost:8088";
    private static final KeyPair SIGNING_KEY = Jwts.SIG.RS256.keyPair().build();
    private ClerkIdentity clerk;

    @BeforeEach
    void configureCachedPublicKey() {
        clerk = new ClerkIdentity(ISSUER, "sk_test_fixture", ORIGIN, JsonMapper.builder().build());
        ReflectionTestUtils.setField(clerk, "keys", Map.of("test-key", SIGNING_KEY.getPublic()));
        ReflectionTestUtils.setField(clerk, "refreshAfter", Instant.now().plusSeconds(60));
    }

    @Test
    void authenticatesAnActiveSessionFromTheConfiguredBrowserOrigin() {
        Instant expiry = Instant.now().plusSeconds(30);
        var session = clerk.verify(token(ISSUER, ORIGIN, "active", expiry));
        assertThat(session.userId()).isEqualTo("user_fixture");
        assertThat(session.expiresAt()).isEqualTo(expiry.getEpochSecond());
    }

    @Test
    void rejectsWrongIssuerOriginPendingSessionAndExpiration() {
        Instant future = Instant.now().plusSeconds(30);
        for (String invalid : new String[]{
                token("https://different.clerk.accounts.dev", ORIGIN, "active", future),
                token(ISSUER, "https://untrusted.example", "active", future),
                token(ISSUER, ORIGIN, "pending", future),
                token(ISSUER, ORIGIN, "active", Instant.now().minusSeconds(30))
        }) {
            assertThatThrownBy(() -> clerk.verify(invalid)).isInstanceOf(JwtException.class);
        }
    }

    private static String token(String issuer, String origin, String status, Instant expiry) {
        return Jwts.builder().header().keyId("test-key").and()
                .issuer(issuer).subject("user_fixture").expiration(Date.from(expiry))
                .claim("sid", "sess_fixture").claim("azp", origin).claim("sts", status)
                .signWith(SIGNING_KEY.getPrivate(), Jwts.SIG.RS256).compact();
    }
}
