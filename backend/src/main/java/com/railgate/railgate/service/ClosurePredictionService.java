package com.railgate.railgate.service;

import com.railgate.railgate.entity.ClosureLog;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.entity.Schedule;
import com.railgate.railgate.repository.ClosureLogRepository;
import com.railgate.railgate.repository.ScheduleRepository;
import com.railgate.railgate.util.TimeUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The Predictive Crossing Closure Engine (rule-based, no machine learning).
 *
 * For each train pass it estimates:
 *   expected arrival = timetable + the delay an operator reported, or else how late this train usually runs here
 *   gate shuts       = expected arrival - lead time
 *   gate reopens     = gate shuts + predicted closure duration
 *
 * The closure duration comes from this crossing's own history (past closures logged by the schedule, by
 * operators and by commuters). Closures around the same hour of day are preferred, so peak-hour patterns
 * show up; with too little history it falls back to the crossing's all-day average, then to its default.
 *
 * These are estimates, not live gate signals, and each carries a confidence and a plain-English basis.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ClosurePredictionService {

    private static final int MAX_PLAUSIBLE_MINS = 90;

    private final ClosureLogRepository logRepo;
    private final ScheduleRepository scheduleRepo;

    @Value("${railgate.gate.close-before-mins:3}")
    private int closeBeforeMins;

    @Value("${railgate.prediction.history-days:30}")
    private int historyDays;

    @Value("${railgate.prediction.min-samples:3}")
    private int minSamples;

    public record DurationEstimate(int mins, String confidence, String basis) {}

    public record DelayEstimate(int mins, int samples) {}

    /** Finished closures of this crossing in the history window, with obvious outliers removed. */
    public List<ClosureLog> historyFor(Long crossingId) {
        LocalDateTime since = TimeUtil.now().minusDays(historyDays);
        return logRepo.findByCrossingIdAndClosedAtAfterOrderByClosedAtDesc(crossingId, since).stream()
                .filter(l -> l.getOpenedAt() != null && l.getDurationMins() != null
                        && l.getDurationMins() >= 1 && l.getDurationMins() <= MAX_PLAUSIBLE_MINS)
                .toList();
    }

    /** Fill in expected arrival, close and reopen estimates, confidence and basis on one schedule. */
    public void apply(Schedule s) {
        apply(s, historyFor(s.getCrossing().getId()));
    }

    public void apply(Schedule s, List<ClosureLog> history) {
        Crossing c = s.getCrossing();
        DelayEstimate typical = typicalDelay(s);
        int known = s.getDelayMins();
        int expectedDelay = known > 0 ? known : typical.mins();

        LocalDateTime arrival = LocalDateTime.of(s.getScheduleDate(), s.getScheduledTime()).plusMinutes(expectedDelay);
        DurationEstimate d = estimateDuration(c, arrival.toLocalTime(), history);
        LocalDateTime close = arrival.minusMinutes(closeBeforeMins);

        s.setExpectedArrival(arrival);
        s.setEstimatedCloseTime(close);
        s.setEstimatedOpenTime(close.plusMinutes(d.mins()));
        s.setPredictedDurationMins(d.mins());
        s.setConfidence(d.confidence());

        String delayNote;
        if (known > 0) {
            delayNote = " Train reported " + known + " min late.";
        } else if (typical.mins() > 0) {
            delayNote = " This train usually runs " + typical.mins() + " min late here (" + typical.samples() + " past runs).";
        } else {
            delayNote = "";
        }
        String basis = d.basis() + delayNote;
        s.setBasis(basis.length() > 390 ? basis.substring(0, 387) + "..." : basis);
    }

    /** Recalculate every upcoming pass from fresh history. Returns how many were updated. */
    @Transactional
    public int refreshUpcoming() {
        List<Schedule> upcoming = scheduleRepo.findLive(TimeUtil.today().minusDays(1),
                EnumSet.of(Schedule.Status.UPCOMING));
        Map<Long, List<ClosureLog>> cache = new HashMap<>();
        for (Schedule s : upcoming) {
            List<ClosureLog> h = cache.computeIfAbsent(s.getCrossing().getId(), this::historyFor);
            apply(s, h);
        }
        return upcoming.size();
    }

    /** How long this crossing usually stays shut right now (used by the route estimator). */
    public int typicalDurationMins(Crossing c) {
        return estimateDuration(c, TimeUtil.now().toLocalTime(), historyFor(c.getId())).mins();
    }

    public DurationEstimate estimateDuration(Crossing c, LocalTime near, List<ClosureLog> history) {
        int hour = near.getHour();
        List<ClosureLog> around = history.stream()
                .filter(l -> hourDistance(l.getClosedAt().getHour(), hour) <= 1)
                .toList();
        double overall = mean(history);

        if (around.size() >= minSamples) {
            int mins = clamp(Math.round((float) mean(around)));
            boolean peak = history.size() >= minSamples && mean(around) >= overall * 1.2;
            String confidence = around.size() >= 8 ? "HIGH" : "MEDIUM";
            String basis = "Around " + String.format("%02d:00", hour) + ", " + around.size()
                    + " past closures here averaged " + mins + " min"
                    + (peak ? " (a peak-hour pattern; the all-day average is " + Math.round(overall) + " min)" : "")
                    + " [" + sourceMix(around) + "].";
            return new DurationEstimate(mins, confidence, basis);
        }
        if (history.size() >= minSamples) {
            int mins = clamp(Math.round((float) overall));
            String confidence = history.size() >= 8 ? "MEDIUM" : "LOW";
            String basis = "Based on " + history.size() + " past closures here averaging " + mins
                    + " min [" + sourceMix(history) + "].";
            return new DurationEstimate(mins, confidence, basis);
        }
        int mins = clamp(c.getAvgClosureDurationMins());
        return new DurationEstimate(mins, "LOW",
                "Not enough history yet, so this uses the crossing's usual " + mins + " min.");
    }

    /** How late this train usually is at this crossing, from its past completed passes. */
    private DelayEstimate typicalDelay(Schedule s) {
        LocalDate today = TimeUtil.today();
        List<Schedule> past = scheduleRepo.findByTrainIdAndCrossingIdAndScheduleDateBetween(
                        s.getTrain().getId(), s.getCrossing().getId(), today.minusDays(historyDays), today.minusDays(1))
                .stream().filter(p -> p.getStatus() == Schedule.Status.COMPLETED).toList();
        if (past.size() < minSamples) return new DelayEstimate(0, past.size());
        double avg = past.stream().mapToInt(Schedule::getDelayMins).average().orElse(0);
        return new DelayEstimate((int) Math.round(avg), past.size());
    }

    // ------------------------------------------------------------------ small helpers

    private static double mean(List<ClosureLog> logs) {
        return logs.stream().mapToInt(ClosureLog::getDurationMins).average().orElse(0);
    }

    private static int hourDistance(int a, int b) {
        int d = Math.abs(a - b);
        return Math.min(d, 24 - d);
    }

    private static int clamp(int mins) {
        return Math.max(2, Math.min(60, mins));
    }

    private static String sourceMix(List<ClosureLog> logs) {
        long scheduled = logs.stream().filter(l -> l.getSource() == ClosureLog.Source.SCHEDULE).count();
        long operator = logs.stream().filter(l -> l.getSource() == ClosureLog.Source.MANUAL).count();
        long crowd = logs.stream().filter(l -> l.getSource() == ClosureLog.Source.CROWD).count();
        List<String> parts = new ArrayList<>();
        if (scheduled > 0) parts.add(scheduled + " scheduled");
        if (operator > 0) parts.add(operator + " operator");
        if (crowd > 0) parts.add(crowd + " commuter-reported");
        return String.join(", ", parts);
    }
}
