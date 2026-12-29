package com.railgate.railgate.scheduler;

import com.railgate.railgate.entity.ClosureLog;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.entity.Schedule;
import com.railgate.railgate.entity.Subscription;
import com.railgate.railgate.repository.CrossingRepository;
import com.railgate.railgate.repository.ScheduleRepository;
import com.railgate.railgate.repository.SubscriptionRepository;
import com.railgate.railgate.service.ClosurePredictionService;
import com.railgate.railgate.service.CrossingStatusService;
import com.railgate.railgate.service.CrowdService;
import com.railgate.railgate.service.NotificationService;
import com.railgate.railgate.util.TimeUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * The gate engine. Every few seconds it walks today's schedules and moves each crossing
 * through OPEN -> CLOSING_SOON -> CLOSED -> OPEN, so gates change without anyone pressing a button.
 * Crossings an operator has taken over by hand (autoMode = false) and crossings under
 * maintenance are left alone.
 */
@Component
@RequiredArgsConstructor
public class GateStatusScheduler {

    private static final DateTimeFormatter HM = DateTimeFormatter.ofPattern("hh:mm a");

    private final ScheduleRepository scheduleRepo;
    private final CrossingRepository crossingRepo;
    private final SubscriptionRepository subscriptionRepo;
    private final CrossingStatusService statusService;
    private final NotificationService notifications;
    private final CrowdService crowd;
    private final ClosurePredictionService prediction;

    @Value("${railgate.gate.closing-soon-mins:5}")
    private int closingSoonMins;

    @Scheduled(fixedDelayString = "${railgate.gate.tick-ms:15000}", initialDelay = 5000)
    @Transactional
    public void tick() {
        LocalDateTime now = TimeUtil.now();

        // 1. move each train's schedule forward in time
        List<Schedule> live = scheduleRepo.findLive(TimeUtil.today().minusDays(1),
                EnumSet.of(Schedule.Status.UPCOMING, Schedule.Status.ACTIVE));
        for (Schedule s : live) {
            if (!now.isBefore(s.getEstimatedOpenTime())) s.setStatus(Schedule.Status.COMPLETED);
            else if (!now.isBefore(s.getEstimatedCloseTime())) s.setStatus(Schedule.Status.ACTIVE);
            else s.setStatus(Schedule.Status.UPCOMING);
        }
        Map<Long, List<Schedule>> byCrossing = live.stream()
                .filter(s -> s.getStatus() != Schedule.Status.COMPLETED)
                .collect(Collectors.groupingBy(s -> s.getCrossing().getId()));

        Map<Long, List<Subscription>> subscribersCache = new HashMap<>();

        // 2. decide what every crossing should be showing right now
        List<Crossing> crossings = crossingRepo.findByActiveTrueOrderByNameAsc();
        crowd.syncAll(crossings); // expire stale commuter consensuses and push the change
        for (Crossing c : crossings) {
            List<Schedule> list = byCrossing.getOrDefault(c.getId(), List.of());

            if (c.isAutoMode() && c.getStatus() != Crossing.Status.MAINTENANCE) {
                Crossing.Status desired = Crossing.Status.OPEN;
                String note = null;
                for (Schedule s : list) {
                    if (s.getStatus() == Schedule.Status.ACTIVE) {
                        desired = Crossing.Status.CLOSED;
                        note = "Train " + s.getTrain().getTrainNumber() + " passing";
                        break;
                    }
                    boolean inWarningWindow = !now.isBefore(s.getEstimatedCloseTime().minusMinutes(closingSoonMins));
                    if (inWarningWindow && desired == Crossing.Status.OPEN) {
                        desired = Crossing.Status.CLOSING_SOON;
                        note = "Train " + s.getTrain().getTrainNumber() + " approaching";
                    }
                }
                if (desired != c.getStatus()) {
                    statusService.apply(c, desired, note, ClosureLog.Source.SCHEDULE);
                }
            }

            // 3. personal "gate closes soon" alerts, one per user per train
            for (Schedule s : list) {
                if (s.getStatus() != Schedule.Status.UPCOMING) continue;
                List<Subscription> subs = subscribersCache.computeIfAbsent(
                        c.getId(), id -> subscriptionRepo.findByCrossingIdFetch(id));
                for (Subscription sub : subs) {
                    boolean due = !now.isBefore(s.getEstimatedCloseTime().minusMinutes(sub.getAlertBeforeMins()));
                    if (due) {
                        notifications.notifyUser(sub.getUser(), c,
                                c.getName() + " closes at " + s.getEstimatedCloseTime().format(HM)
                                        + " for train " + s.getTrain().getTrainNumber()
                                        + (s.getDelayMins() > 0 ? " (running " + s.getDelayMins() + " min late)" : "")
                                        + ".",
                                "ALERT:" + s.getId() + ":" + sub.getUser().getId() + ":" + s.getDelayMins());
                    }
                }
            }
        }
    }

    /** Re-estimates every upcoming closure window as new history and delays come in. */
    @Scheduled(fixedDelayString = "${railgate.prediction.refresh-ms:300000}", initialDelay = 20000)
    @Transactional
    public void refreshPredictions() {
        prediction.refreshUpcoming();
    }
}
