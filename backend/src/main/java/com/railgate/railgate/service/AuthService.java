package com.railgate.railgate.service;

import com.railgate.railgate.dto.Dtos.*;
import com.railgate.railgate.entity.User;
import com.railgate.railgate.exception.ApiException;
import com.railgate.railgate.repository.UserRepository;
import com.railgate.railgate.security.JwtService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepo;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    @Transactional
    public AuthResponse register(RegisterRequest r) {
        String email = r.email().trim().toLowerCase();
        if (userRepo.existsByEmail(email)) {
            throw ApiException.conflict("An account with this email already exists");
        }
        User u = userRepo.save(User.builder()
                .name(r.name().trim()).email(email).password(encoder.encode(r.password())).build());
        return tokens(u);
    }

    public AuthResponse login(LoginRequest r) {
        User u = userRepo.findByEmail(r.email().trim().toLowerCase()).orElse(null);
        if (u == null || !u.isActive() || !encoder.matches(r.password(), u.getPassword())) {
            throw ApiException.unauthorized("Invalid email or password");
        }
        return tokens(u);
    }

    public AuthResponse refresh(String refreshToken) {
        try {
            Claims claims = jwt.parse(refreshToken);
            if (!"refresh".equals(claims.get("type", String.class))) {
                throw ApiException.unauthorized("Invalid refresh token");
            }
            User u = userRepo.findByEmail(claims.getSubject())
                    .filter(User::isActive)
                    .orElseThrow(() -> ApiException.unauthorized("Invalid refresh token"));
            return tokens(u);
        } catch (JwtException | IllegalArgumentException e) {
            throw ApiException.unauthorized("Session expired. Please log in again");
        }
    }

    @Transactional
    public void changePassword(String email, ChangePasswordRequest r) {
        User u = userRepo.findByEmail(email).orElseThrow(() -> ApiException.notFound("User not found"));
        if (!encoder.matches(r.oldPassword(), u.getPassword())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        u.setPassword(encoder.encode(r.newPassword()));
    }

    private AuthResponse tokens(User u) {
        return new AuthResponse(u.getId(), u.getName(), u.getEmail(), u.getRole().name(),
                jwt.accessToken(u.getEmail(), u.getRole().name()),
                jwt.refreshToken(u.getEmail(), u.getRole().name()));
    }
}
