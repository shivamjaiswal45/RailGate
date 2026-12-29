package com.railgate.railgate.controller;

import com.railgate.railgate.dto.ApiResponse;
import com.railgate.railgate.dto.Dtos.*;
import com.railgate.railgate.service.ScheduleService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/schedules")
@RequiredArgsConstructor
public class ScheduleController {

    private final ScheduleService scheduleService;

    @GetMapping
    public ApiResponse<List<ScheduleResponse>> byDate(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ApiResponse.ok(scheduleService.forDate(date));
    }

    @GetMapping("/crossing/{crossingId}")
    public ApiResponse<List<ScheduleResponse>> byCrossing(
            @PathVariable Long crossingId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ApiResponse.ok(scheduleService.forCrossing(crossingId, date));
    }

    @PostMapping
    public ApiResponse<ScheduleResponse> create(@Valid @RequestBody ScheduleRequest r, Authentication auth) {
        return ApiResponse.ok("Schedule added", scheduleService.create(r, auth.getName()));
    }

    @PatchMapping("/{id}/delay")
    public ApiResponse<ScheduleResponse> delay(@PathVariable Long id, @Valid @RequestBody DelayRequest r,
                                               Authentication auth) {
        return ApiResponse.ok("Delay saved", scheduleService.delay(id, r.delayMins(), auth.getName()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> cancel(@PathVariable Long id, Authentication auth) {
        scheduleService.cancel(id, auth.getName());
        return ApiResponse.ok("Train cancelled for this crossing", null);
    }
}
