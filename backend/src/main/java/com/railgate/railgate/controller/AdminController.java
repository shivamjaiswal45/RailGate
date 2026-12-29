package com.railgate.railgate.controller;

import com.railgate.railgate.dto.ApiResponse;
import com.railgate.railgate.dto.Dtos.*;
import com.railgate.railgate.service.AnalyticsService;
import com.railgate.railgate.service.CrossingService;
import com.railgate.railgate.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final UserService userService;
    private final CrossingService crossingService;
    private final AnalyticsService analyticsService;

    @GetMapping("/dashboard")
    public ApiResponse<DashboardResponse> dashboard() {
        return ApiResponse.ok(analyticsService.dashboard());
    }

    @GetMapping("/users")
    public ApiResponse<List<UserResponse>> users() {
        return ApiResponse.ok(userService.all());
    }

    @PatchMapping("/users/{id}/role")
    public ApiResponse<UserResponse> role(@PathVariable Long id, @Valid @RequestBody RoleRequest r,
                                          Authentication auth) {
        return ApiResponse.ok("Role updated", userService.setRole(id, r.role(), auth.getName()));
    }

    @PatchMapping("/users/{id}/active")
    public ApiResponse<UserResponse> active(@PathVariable Long id, @Valid @RequestBody ActiveRequest r,
                                            Authentication auth) {
        return ApiResponse.ok("Account updated", userService.setActive(id, r.active(), auth.getName()));
    }

    @PatchMapping("/crossings/{id}/operator")
    public ApiResponse<CrossingResponse> assign(@PathVariable Long id, @RequestBody AssignOperatorRequest r) {
        return ApiResponse.ok("Operator updated", crossingService.assignOperator(id, r.userId()));
    }

    @GetMapping("/export/closures")
    public ResponseEntity<String> exportClosures() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=closures-30-days.csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(analyticsService.closuresCsv());
    }
}
