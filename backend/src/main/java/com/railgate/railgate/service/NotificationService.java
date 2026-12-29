package com.railgate.railgate.service;

import com.railgate.railgate.dto.Dtos.AlertEvent;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.entity.Notification;
import com.railgate.railgate.entity.User;
import com.railgate.railgate.repository.NotificationRepository;
import com.railgate.railgate.repository.SubscriptionRepository;
import com.railgate.railgate.repository.UserRepository;
import com.railgate.railgate.websocket.BroadcastService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepo;
    private final SubscriptionRepository subscriptionRepo;
    private final UserRepository userRepo;
    private final BroadcastService broadcast;

    /** refKey makes the alert idempotent: the same key is never delivered twice to one user. */
    @Transactional
    public void notifyUser(User user, Crossing crossing, String message, String refKey) {
        if (refKey != null && notificationRepo.existsByUserIdAndRefKey(user.getId(), refKey)) return;
        Notification n = notificationRepo.save(Notification.builder()
                .user(user).crossing(crossing).message(message).refKey(refKey).build());
        broadcast.alert(user.getId(), new AlertEvent(n.getId(), n.getMessage(),
                crossing == null ? null : crossing.getId(), crossing == null ? null : crossing.getName(),
                n.getCreatedAt() == null ? null : n.getCreatedAt().toString()));
    }

    @Transactional
    public void notifySubscribers(Crossing crossing, String message) {
        notifySubscribers(crossing, message, null);
    }

    /** With a refKey, each watcher is told at most once for that key. */
    @Transactional
    public void notifySubscribers(Crossing crossing, String message, String refKey) {
        subscriptionRepo.findByCrossingIdFetch(crossing.getId())
                .forEach(s -> notifyUser(s.getUser(), crossing, message, refKey));
    }

    /** Assigned operator plus every admin. */
    @Transactional
    public void notifyStaff(Crossing crossing, String message, String refKey) {
        Map<Long, User> staff = new LinkedHashMap<>();
        userRepo.findByRole(User.Role.ADMIN).forEach(u -> staff.put(u.getId(), u));
        if (crossing.getOperator() != null) {
            staff.put(crossing.getOperator().getId(), crossing.getOperator());
        }
        staff.values().forEach(u -> notifyUser(u, crossing, message, refKey));
    }
}
