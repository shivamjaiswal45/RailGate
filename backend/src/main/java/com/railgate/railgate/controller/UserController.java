package com.railgate.railgate.controller;

import com.railgate.railgate.dto.ApiResponse;
import com.railgate.railgate.dto.Dtos.*;
import com.railgate.railgate.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping
    public ApiResponse<UserResponse> me(Authentication auth) {
        return ApiResponse.ok(userService.me(auth.getName()));
    }

    @GetMapping("/subscriptions")
    public ApiResponse<List<SubscriptionResponse>> subscriptions(Authentication auth) {
        return ApiResponse.ok(userService.subscriptions(auth.getName()));
    }

    @PutMapping("/subscriptions/{crossingId}")
    public ApiResponse<Void> subscribe(@PathVariable Long crossingId,
                                       @Valid @RequestBody SubscribeRequest r, Authentication auth) {
        userService.subscribe(auth.getName(), crossingId, r.alertBeforeMins());
        return ApiResponse.ok("Subscribed", null);
    }

    @DeleteMapping("/subscriptions/{crossingId}")
    public ApiResponse<Void> unsubscribe(@PathVariable Long crossingId, Authentication auth) {
        userService.unsubscribe(auth.getName(), crossingId);
        return ApiResponse.ok("Unsubscribed", null);
    }

    @GetMapping("/notifications")
    public ApiResponse<List<NotificationResponse>> notifications(Authentication auth) {
        return ApiResponse.ok(userService.notifications(auth.getName()));
    }

    @GetMapping("/notifications/unread-count")
    public ApiResponse<Long> unread(Authentication auth) {
        return ApiResponse.ok(userService.unreadCount(auth.getName()));
    }

    @PatchMapping("/notifications/read-all")
    public ApiResponse<Void> readAll(Authentication auth) {
        userService.markAllRead(auth.getName());
        return ApiResponse.ok("All notifications marked as read", null);
    }
}
