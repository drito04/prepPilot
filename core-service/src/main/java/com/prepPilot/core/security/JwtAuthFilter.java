package com.prepPilot.core.security;

import com.prepPilot.core.exception.ApiException;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

public class JwtAuthFilter extends OncePerRequestFilter {

    public static final String ERROR_ATTR = "auth.error";
    public static final String CLERK_SESSION_ATTR = "auth.clerk.session";

    private final JwtService jwtService;
    private final ClerkIdentity clerk;
    private final ClerkAccounts accounts;
    private final SecurityErrorHandler errors;

    public JwtAuthFilter(JwtService jwtService, ClerkIdentity clerk, ClerkAccounts accounts, SecurityErrorHandler errors) {
        this.jwtService = jwtService;
        this.clerk = clerk;
        this.accounts = accounts;
        this.errors = errors;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {

        String header = request.getHeader(HttpHeaders.AUTHORIZATION);

        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7).trim();
            try {
                AuthPrincipal principal;
                if (clerk.enabled()) {
                    var session = clerk.verify(token);
                    boolean refreshProfile = "GET".equals(request.getMethod())
                            && "/api/me".equals(request.getRequestURI().substring(request.getContextPath().length()));
                    principal = accounts.resolve(session.userId(), refreshProfile);
                    request.setAttribute(CLERK_SESSION_ATTR, session);
                } else {
                    principal = jwtService.parse(token);
                }
                var authentication = new UsernamePasswordAuthenticationToken(
                        principal, null,
                        List.of(new SimpleGrantedAuthority("ROLE_" + principal.role().name())));
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } catch (ExpiredJwtException e) {
                request.setAttribute(ERROR_ATTR, "Token expired");
            } catch (JwtException | IllegalArgumentException e) {
                request.setAttribute(ERROR_ATTR, "Invalid token");
            } catch (ApiException e) {
                errors.write(request, response, e.getStatus(), e.getMessage());
                return;
            }
        }

        chain.doFilter(request, response);
    }
}
