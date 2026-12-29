package com.railgate.railgate.controller;

import com.railgate.railgate.dto.ApiResponse;
import com.railgate.railgate.dto.Dtos.ReportRequest;
import com.railgate.railgate.dto.Dtos.ReportResponse;
import com.railgate.railgate.dto.Dtos.VoteRequest;
import com.railgate.railgate.service.CrowdService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
public class ReportController {

    private final CrowdService crowdService;

    /** "This is what the gate is really doing." */
    @PostMapping
    public ApiResponse<ReportResponse> submit(@Valid @RequestBody ReportRequest r, Authentication auth) {
        return ApiResponse.ok("Thanks, your report was recorded", crowdService.submit(auth.getName(), r));
    }

    /** Verify (agree = true) or dispute (agree = false) another commuter's report. */
    @PostMapping("/{id}/vote")
    public ApiResponse<ReportResponse> vote(@PathVariable Long id, @Valid @RequestBody VoteRequest r,
                                            Authentication auth) {
        return ApiResponse.ok("Vote recorded", crowdService.vote(auth.getName(), id, r.agree()));
    }

    /** Operator or admin dismisses a wrong report. */
    @PatchMapping("/{id}/resolve")
    public ApiResponse<Void> dismiss(@PathVariable Long id, Authentication auth) {
        crowdService.dismiss(id, auth.getName());
        return ApiResponse.ok("Report dismissed", null);
    }
}
