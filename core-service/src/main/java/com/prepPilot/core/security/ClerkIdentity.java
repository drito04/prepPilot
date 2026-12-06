package com.prepPilot.core.security;

import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import com.prepPilot.core.exception.ApiException;
import java.io.IOException;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class ClerkIdentity {
    private final String issuer;
    private final String secret;
    private final Set<String> authorizedParties;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
    private Map<String, PublicKey> keys = Map.of();
    private Instant refreshAfter = Instant.EPOCH;
    private Instant nextRefreshAttempt = Instant.EPOCH;

    public ClerkIdentity(@Value("${app.clerk.issuer}") String issuer,
                         @Value("${app.clerk.secret-key}") String secret,
                         @Value("${app.clerk.authorized-parties}") String parties,
                         ObjectMapper json) {
        this.issuer = issuer.strip().replaceFirst("/$", "");
        this.secret = secret.strip();
        this.authorizedParties = Arrays.stream(parties.split(",")).map(String::strip)
                .filter(value -> !value.isEmpty()).collect(Collectors.toUnmodifiableSet());
        this.json = json;
        if (enabled()) {
            URI uri = URI.create(this.issuer);
            if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                    || !uri.getPath().isEmpty() || uri.getQuery() != null || uri.getFragment() != null
                    || this.secret.isBlank() || authorizedParties.isEmpty()) {
                throw new IllegalStateException("Clerk requires an HTTPS issuer, secret key and authorized browser origins");
            }
        } else if (!this.secret.isBlank()) {
            throw new IllegalStateException("Set CLERK_ISSUER when configuring CLERK_SECRET_KEY");
        }
    }

    public boolean enabled() {
        return !issuer.isEmpty();
    }

    public record Session(String userId, long expiresAt) {}
    public record Profile(String email, String fullName) {}

    public Session verify(String token) {
        var claims = Jwts.parser().requireIssuer(issuer).clockSkewSeconds(5)
                .keyLocator(header -> {
                    if (!"RS256".equals(header.getAlgorithm()) || !(header.get("kid") instanceof String kid)
                            || kid.isBlank() || kid.length() > 255) {
                        throw new JwtException("Invalid Clerk signing key");
                    }
                    return signingKey(kid);
                }).build().parseSignedClaims(token).getPayload();

        String subject = claims.getSubject();
        String status = claims.get("sts", String.class);
        String authorizedParty = claims.get("azp", String.class);
        String sessionId = claims.get("sid", String.class);
        if (subject == null || !subject.matches("user_[A-Za-z0-9]{1,249}")
                || sessionId == null || !sessionId.startsWith("sess_")
                || authorizedParty == null || !authorizedParties.contains(authorizedParty)
                || (status != null && !"active".equals(status))
                || claims.getExpiration() == null || !claims.getExpiration().toInstant().isAfter(Instant.now())) {
            throw new JwtException("Invalid Clerk session");
        }
        return new Session(subject, claims.getExpiration().toInstant().getEpochSecond());
    }

    public Profile profile(String userId) {
        var request = HttpRequest.newBuilder(URI.create("https://api.clerk.com/v1/users/" + userId))
                .header("Authorization", "Bearer " + secret);
        JsonNode user = fetch(request, true);
        if (user.path("banned").asBoolean(false) || user.path("locked").asBoolean(false)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This Clerk account is disabled");
        }
        String primary = user.path("primary_email_address_id").asText("");
        for (JsonNode entry : user.path("email_addresses")) {
            if (!primary.isBlank() && primary.equals(entry.path("id").asText())
                    && "verified".equals(entry.path("verification").path("status").asText())) {
                String email = entry.path("email_address").asText("").strip();
                String name = (user.path("first_name").asText("") + " "
                        + user.path("last_name").asText("")).strip();
                if (!email.isEmpty() && email.length() <= 255) {
                    if (name.isBlank()) name = email;
                    if (name.codePointCount(0, name.length()) > 120) {
                        name = name.substring(0, name.offsetByCodePoints(0, 120));
                    }
                    return new Profile(email, name);
                }
            }
        }
        throw new ApiException(HttpStatus.FORBIDDEN, "Verify a primary email address in Clerk");
    }

    private synchronized PublicKey signingKey(String kid) {
        Instant now = Instant.now();
        if ((!keys.containsKey(kid) || !now.isBefore(refreshAfter)) && !now.isBefore(nextRefreshAttempt)) {
            nextRefreshAttempt = now.plusSeconds(15);
            JsonNode jwks = fetch(HttpRequest.newBuilder(URI.create(issuer + "/.well-known/jwks.json")), false);
            Map<String, PublicKey> next = new HashMap<>();
            try {
                var factory = KeyFactory.getInstance("RSA");
                for (JsonNode key : jwks.path("keys")) {
                    if (!"RSA".equals(key.path("kty").asText())
                            || !"RS256".equals(key.path("alg").asText("RS256"))
                            || !"sig".equals(key.path("use").asText("sig"))) continue;
                    String id = key.path("kid").asText("");
                    if (id.isBlank()) continue;
                    next.put(id, factory.generatePublic(new RSAPublicKeySpec(
                            unsigned(key.path("n").asText()), unsigned(key.path("e").asText()))));
                }
            } catch (GeneralSecurityException | IllegalArgumentException e) {
                throw unavailable();
            }
            if (next.isEmpty()) throw unavailable();
            keys = Map.copyOf(next);
            refreshAfter = now.plus(Duration.ofMinutes(15));
        }
        if (!now.isBefore(refreshAfter)) throw unavailable();
        PublicKey key = keys.get(kid);
        if (key == null) throw new JwtException("Unknown Clerk signing key");
        return key;
    }

    private static BigInteger unsigned(String value) {
        return new BigInteger(1, Base64.getUrlDecoder().decode(value));
    }

    private JsonNode fetch(HttpRequest.Builder request, boolean profile) {
        try {
            var response = http.send(request.timeout(Duration.ofSeconds(6)).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
            if (profile && response.statusCode() == 404) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Clerk account no longer exists");
            }
            if (response.statusCode() != 200) throw unavailable();
            return json.readTree(response.body());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw unavailable();
        } catch (IOException | tools.jackson.core.JacksonException e) {
            throw unavailable();
        }
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Clerk is temporarily unavailable");
    }
}
