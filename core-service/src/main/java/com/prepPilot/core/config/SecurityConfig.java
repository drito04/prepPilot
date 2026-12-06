package com.prepPilot.core.config;

import com.prepPilot.core.security.JwtAuthFilter;
import com.prepPilot.core.security.ClerkAccounts;
import com.prepPilot.core.security.ClerkIdentity;
import com.prepPilot.core.security.JwtService;
import com.prepPilot.core.security.SecurityErrorHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http,
                                    JwtService jwtService,
                                    ClerkIdentity clerk,
                                    ClerkAccounts clerkAccounts,
                                    SecurityErrorHandler errorHandler) throws Exception {
        String[] passwordEndpoints = {"/api/auth/register", "/api/auth/login", "/api/auth/verify-email",
                "/api/auth/resend-verification", "/api/auth/forgot-password", "/api/auth/reset-password"};
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(e -> e
                        .authenticationEntryPoint(errorHandler)
                        .accessDeniedHandler(errorHandler))
                .authorizeHttpRequests(a -> {
                    if (clerk.enabled()) {
                        a.requestMatchers(passwordEndpoints).denyAll().requestMatchers("/api/admin/users").denyAll();
                    } else {
                        a.requestMatchers(passwordEndpoints).permitAll();
                    }
                    a.requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                            .requestMatchers("/api/admin/**").hasRole("ADMIN")
                            .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                            .anyRequest().authenticated();
                })
                .addFilterBefore(new JwtAuthFilter(jwtService, clerk, clerkAccounts, errorHandler),
                        UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
