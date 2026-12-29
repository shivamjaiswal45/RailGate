package com.railgate.railgate.controller;

import com.railgate.railgate.dto.ApiResponse;
import com.railgate.railgate.dto.Dtos.RouteEstimateResponse;
import com.railgate.railgate.dto.Dtos.RouteRequest;
import com.railgate.railgate.service.RouteService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/route")
@RequiredArgsConstructor
public class RouteController {

    private final RouteService routeService;

    @PostMapping("/estimate")
    public ApiResponse<RouteEstimateResponse> estimate(@Valid @RequestBody RouteRequest r) {
        return ApiResponse.ok(routeService.estimate(r));
    }
}
