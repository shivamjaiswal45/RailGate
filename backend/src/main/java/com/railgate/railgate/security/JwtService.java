package com.railgate.railgate.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtService {

    private final SecretKey key;
    private final long accessMs;
    private final long refreshMs;

    public JwtService(@Value("${railgate.jwt.secret}") String secret,
                      @Value("${railgate.jwt.access-expiration-ms}") long accessMs,
                      @Value("${railgate.jwt.refresh-expiration-ms}") long refreshMs) {
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) {
            throw new IllegalStateException("railgate.jwt.secret must be at least 32 characters long");
        }
        this.key = Keys.hmacShaKeyFor(bytes);
        this.accessMs = accessMs;
        this.refreshMs = refreshMs;
    }

    public String accessToken(String email, String role) {
        return build(email, role, "access", accessMs);
    }

    public String refreshToken(String email, String role) {
        return build(email, role, "refresh", refreshMs);
    }

    private String build(String email, String role, String type, long ttlMs) {
        long now = System.currentTimeMillis();
        return Jwts.builder()
                .subject(email)
                .claim("role", role)
                .claim("type", type)
                .issuedAt(new Date(now))
                .expiration(new Date(now + ttlMs))
                .signWith(key)
                .compact();
    }

    /** Throws a JwtException if the token is forged, malformed or expired. */
    public Claims parse(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }
}
