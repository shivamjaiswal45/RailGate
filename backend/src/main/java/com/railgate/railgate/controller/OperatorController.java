package com.railgate.railgate.controller;

import com.railgate.railgate.dto.ApiResponse;
import com.railgate.railgate.dto.Dtos.CrossingResponse;
import com.railgate.railgate.service.CrossingService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/operator")
@RequiredArgsConstructor
public class OperatorController {

    private final CrossingService crossingService;

    @GetMapping("/crossings")
    public ApiResponse<List<CrossingResponse>> myCrossings(Authentication auth) {
        return ApiResponse.ok(crossingService.managedBy(auth.getName()));
    }
}
