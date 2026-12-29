package com.railgate.railgate.config;

import com.railgate.railgate.repository.UserRepository;
import com.railgate.railgate.security.JwtAuthFilter;
import com.railgate.railgate.security.JwtService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtService jwtService,
                                                   UserRepository users) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .cors(Customizer.withDefaults())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(e -> e
                .authenticationEntryPoint((req, res, ex) -> json(res, 401, "Please log in to continue"))
                .accessDeniedHandler((req, res, ex) -> json(res, 403, "You do not have permission to do that")))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/ws/**", "/error").permitAll()
                .requestMatchers("/api/auth/refresh", "/api/auth/login", "/api/auth/register").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/route/estimate").permitAll()

                // staff-only reads (must come before the public GET rules)
                .requestMatchers(HttpMethod.GET, "/api/crossings/*/analytics").hasAnyRole("OPERATOR", "ADMIN")

                // public reads
                .requestMatchers(HttpMethod.GET, "/api/crossings", "/api/crossings/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/trains", "/api/trains/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/schedules", "/api/schedules/**").permitAll()

                // operator + admin
                .requestMatchers(HttpMethod.PATCH, "/api/crossings/*/status").hasAnyRole("OPERATOR", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/schedules").hasAnyRole("OPERATOR", "ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/schedules/*/delay").hasAnyRole("OPERATOR", "ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/schedules/*").hasAnyRole("OPERATOR", "ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/reports/*/resolve").hasAnyRole("OPERATOR", "ADMIN")
                .requestMatchers("/api/operator/**").hasAnyRole("OPERATOR", "ADMIN")

                // admin only
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers("/api/crossings", "/api/crossings/**").hasRole("ADMIN")
                .requestMatchers("/api/trains", "/api/trains/**").hasRole("ADMIN")

                // everything else (profile, subscriptions, reports, ...) needs a login
                .anyRequest().authenticated())
            .addFilterBefore(new JwtAuthFilter(jwtService, users), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    private static void json(HttpServletResponse res, int status, String message) throws IOException {
        res.setStatus(status);
        res.setContentType("application/json");
        res.getWriter().write("{\"success\":false,\"message\":\"" + message + "\"}");
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /** Declared so Spring Boot does not generate its random default user. Login is done by AuthService. */
    @Bean
    public UserDetailsService userDetailsService(UserRepository users) {
        return email -> users.findByEmail(email)
                .map(u -> org.springframework.security.core.userdetails.User.withUsername(u.getEmail())
                        .password(u.getPassword())
                        .roles(u.getRole().name())
                        .disabled(!u.isActive())
                        .build())
                .orElseThrow(() -> new UsernameNotFoundException(email));
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${railgate.cors.allowed-origins}") String origins) {
        CorsConfiguration cfg = new CorsConfiguration();
        List<String> list = Arrays.stream(origins.split(",")).map(String::trim).toList();
        cfg.setAllowedOrigins(list);
        cfg.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cfg.setAllowedHeaders(List.of("*"));
        cfg.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cfg);
        return source;
    }
}
