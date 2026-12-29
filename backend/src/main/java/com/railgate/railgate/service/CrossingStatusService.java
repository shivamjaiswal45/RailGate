package com.railgate.railgate.service;

import com.railgate.railgate.entity.ClosureLog;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.repository.ClosureLogRepository;
import com.railgate.railgate.repository.CrossingRepository;
import com.railgate.railgate.util.TimeUtil;
import com.railgate.railgate.websocket.BroadcastService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;

/**
 * The one place a gate's status can change. Whether the change came from the schedule engine
 * or from an operator, it is logged, saved and pushed to every connected browser from here.
 */
@Service
@RequiredArgsConstructor
public class CrossingStatusService {

    private final CrossingRepository crossingRepo;
    private final ClosureLogRepository logRepo;
    private final NotificationService notifications;
    private final BroadcastService broadcast;
    private final CrowdService crowd;

    @Transactional
    public void apply(Crossing c, Crossing.Status next, String note, ClosureLog.Source source) {
        LocalDateTime now = TimeUtil.now();
        Crossing.Status prev = c.getStatus();
        c.setStatusNote(note);

        if (prev != next) {
            c.setStatus(next);
            c.setLastStatusChange(now);

            if (next == Crossing.Status.CLOSED) {
                logRepo.save(ClosureLog.builder().crossing(c).closedAt(now).source(source).build());
            } else if (prev == Crossing.Status.CLOSED) {
                logRepo.findFirstByCrossingIdAndOpenedAtIsNullAndSourceNotOrderByClosedAtDesc(
                                c.getId(), ClosureLog.Source.CROWD)
                        .ifPresent(log -> {
                            log.setOpenedAt(now);
                            long secs = Duration.between(log.getClosedAt(), now).toSeconds();
                            log.setDurationMins((int) Math.max(1, Math.ceil(secs / 60.0)));
                        });
            }

            if (source == ClosureLog.Source.MANUAL) {
                notifications.notifySubscribers(c,
                        c.getName() + " (" + c.getCode() + ") is now " + pretty(next));
            }
        }
        crossingRepo.save(c);
        Consensus k = crowd.refresh(c);
        broadcast.gate(c, k);
    }

    private static String pretty(Crossing.Status s) {
        return switch (s) {
            case OPEN -> "open";
            case CLOSING_SOON -> "closing soon";
            case CLOSED -> "closed";
            case MAINTENANCE -> "under maintenance";
        };
    }
}
