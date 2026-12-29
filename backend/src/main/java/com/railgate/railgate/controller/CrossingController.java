package com.railgate.railgate.controller;

import com.railgate.railgate.dto.ApiResponse;
import com.railgate.railgate.dto.Dtos.*;
import com.railgate.railgate.service.AnalyticsService;
import com.railgate.railgate.service.CrossingService;
import com.railgate.railgate.service.CrowdService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/crossings")
@RequiredArgsConstructor
public class CrossingController {

    private final CrossingService crossingService;
    private final AnalyticsService analyticsService;
    private final CrowdService crowdService;

    @GetMapping
    public ApiResponse<List<CrossingResponse>> list() {
        return ApiResponse.ok(crossingService.list());
    }

    @GetMapping("/nearby")
    public ApiResponse<List<CrossingResponse>> nearby(@RequestParam double lat, @RequestParam double lng,
                                                      @RequestParam(defaultValue = "10") double radiusKm) {
        return ApiResponse.ok(crossingService.nearby(lat, lng, radiusKm));
    }

    @GetMapping("/{id}")
    public ApiResponse<CrossingDetailResponse> detail(@PathVariable Long id) {
        return ApiResponse.ok(crossingService.detail(id));
    }

    /** Live commuter reports with vote counts. Public; logged-in users also see their own vote. */
    @GetMapping("/{id}/reports")
    public ApiResponse<List<ReportResponse>> reports(@PathVariable Long id, Authentication auth) {
        String email = (auth == null || auth instanceof AnonymousAuthenticationToken) ? null : auth.getName();
        return ApiResponse.ok(crowdService.activeReports(id, email));
    }

    @GetMapping("/{id}/analytics")
    public ApiResponse<AnalyticsResponse> analytics(@PathVariable Long id, Authentication auth) {
        return ApiResponse.ok(analyticsService.forCrossing(id, auth.getName()));
    }

    @PostMapping
    public ApiResponse<CrossingResponse> create(@Valid @RequestBody CrossingRequest r) {
        return ApiResponse.ok("Crossing created", crossingService.create(r));
    }

    @PutMapping("/{id}")
    public ApiResponse<CrossingResponse> update(@PathVariable Long id, @Valid @RequestBody CrossingRequest r) {
        return ApiResponse.ok("Crossing updated", crossingService.update(id, r));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deactivate(@PathVariable Long id) {
        crossingService.deactivate(id);
        return ApiResponse.ok("Crossing deactivated", null);
    }

    @PatchMapping("/{id}/status")
    public ApiResponse<CrossingResponse> setStatus(@PathVariable Long id, @RequestBody StatusRequest r,
                                                   Authentication auth) {
        return ApiResponse.ok("Status updated", crossingService.setStatus(id, r, auth.getName()));
    }
}
