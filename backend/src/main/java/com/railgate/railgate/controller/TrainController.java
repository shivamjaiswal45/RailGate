package com.railgate.railgate.controller;

import com.railgate.railgate.dto.ApiResponse;
import com.railgate.railgate.dto.Dtos.TrainRequest;
import com.railgate.railgate.dto.Dtos.TrainResponse;
import com.railgate.railgate.service.TrainService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/trains")
@RequiredArgsConstructor
public class TrainController {

    private final TrainService trainService;

    @GetMapping
    public ApiResponse<List<TrainResponse>> list() {
        return ApiResponse.ok(trainService.list());
    }

    @GetMapping("/{id}")
    public ApiResponse<TrainResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(trainService.get(id));
    }

    @PostMapping
    public ApiResponse<TrainResponse> create(@Valid @RequestBody TrainRequest r) {
        return ApiResponse.ok("Train added", trainService.create(r));
    }

    @PutMapping("/{id}")
    public ApiResponse<TrainResponse> update(@PathVariable Long id, @Valid @RequestBody TrainRequest r) {
        return ApiResponse.ok("Train updated", trainService.update(id, r));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deactivate(@PathVariable Long id) {
        trainService.deactivate(id);
        return ApiResponse.ok("Train deactivated", null);
    }
}
