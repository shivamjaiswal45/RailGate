package com.railgate.railgate.service;

import com.railgate.railgate.dto.Dtos.*;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.entity.Notification;
import com.railgate.railgate.entity.Subscription;
import com.railgate.railgate.entity.User;
import com.railgate.railgate.exception.ApiException;
import com.railgate.railgate.repository.*;
import com.railgate.railgate.util.Mappers;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository userRepo;
    private final CrossingRepository crossingRepo;
    private final SubscriptionRepository subscriptionRepo;
    private final NotificationRepository notificationRepo;
    private final AccessService access;
    private final CrowdService crowd;

    public UserResponse me(String email) {
        return Mappers.user(access.currentUser(email));
    }

    // ---------- subscriptions ----------
    public List<SubscriptionResponse> subscriptions(String email) {
        User u = access.currentUser(email);
        List<Subscription> subs = subscriptionRepo.findByUserIdFetch(u.getId());
        Map<Long, Consensus> ks = crowd.consensusFor(subs.stream().map(Subscription::getCrossing).toList());
        return subs.stream()
                .map(s -> new SubscriptionResponse(s.getId(),
                        Mappers.crossingWith(s.getCrossing(), ks.get(s.getCrossing().getId())), s.getAlertBeforeMins()))
                .toList();
    }

    @Transactional
    public void subscribe(String email, Long crossingId, Integer alertBeforeMins) {
        User u = access.currentUser(email);
        Crossing c = crossingRepo.findById(crossingId)
                .orElseThrow(() -> ApiException.notFound("Crossing not found"));
        int mins = alertBeforeMins == null ? 10 : alertBeforeMins;
        Subscription s = subscriptionRepo.findByUserIdAndCrossingId(u.getId(), c.getId()).orElse(null);
        if (s == null) {
            subscriptionRepo.save(Subscription.builder().user(u).crossing(c).alertBeforeMins(mins).build());
        } else {
            s.setAlertBeforeMins(mins);
        }
    }

    @Transactional
    public void unsubscribe(String email, Long crossingId) {
        User u = access.currentUser(email);
        subscriptionRepo.findByUserIdAndCrossingId(u.getId(), crossingId).ifPresent(subscriptionRepo::delete);
    }

    // ---------- notifications ----------
    public List<NotificationResponse> notifications(String email) {
        User u = access.currentUser(email);
        return notificationRepo.findTop50ByUserIdOrderByCreatedAtDesc(u.getId())
                .stream().map(Mappers::notification).toList();
    }

    public long unreadCount(String email) {
        return notificationRepo.countByUserIdAndSeenFalse(access.currentUser(email).getId());
    }

    @Transactional
    public void markAllRead(String email) {
        User u = access.currentUser(email);
        List<Notification> unread = notificationRepo.findByUserIdAndSeenFalse(u.getId());
        unread.forEach(n -> n.setSeen(true));
    }

    // ---------- admin ----------
    public List<UserResponse> all() {
        return userRepo.findAll().stream().map(Mappers::user).toList();
    }

    @Transactional
    public UserResponse setRole(Long userId, String role, String actingEmail) {
        User u = userRepo.findById(userId).orElseThrow(() -> ApiException.notFound("User not found"));
        if (u.getEmail().equalsIgnoreCase(actingEmail)) {
            throw ApiException.badRequest("You cannot change your own role");
        }
        try {
            u.setRole(User.Role.valueOf(role.trim().toUpperCase()));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("Role must be USER, OPERATOR or ADMIN");
        }
        return Mappers.user(u);
    }

    @Transactional
    public UserResponse setActive(Long userId, boolean active, String actingEmail) {
        User u = userRepo.findById(userId).orElseThrow(() -> ApiException.notFound("User not found"));
        if (u.getEmail().equalsIgnoreCase(actingEmail)) {
            throw ApiException.badRequest("You cannot deactivate your own account");
        }
        u.setActive(active);
        return Mappers.user(u);
    }
}
