package com.railgate.railgate.service;

import com.railgate.railgate.dto.Dtos.*;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.entity.Schedule;
import com.railgate.railgate.repository.CrossingRepository;
import com.railgate.railgate.repository.ScheduleRepository;
import com.railgate.railgate.util.GeoUtil;
import com.railgate.railgate.util.TimeUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Route delay estimator.
 *
 * 1. Finds the crossings within a corridor of the route (A to B, or A to via to B for a detour).
 * 2. Predicts when the traveller reaches each one, including time already lost at earlier gates.
 * 3. Checks that moment against the estimated closure windows, and against any closure that
 *    commuters or an operator report as happening right now.
 * 4. Adds up the waiting time, and tries departing earlier and later around the planned time.
 *
 * Distances are straight lines and speed is an assumed average, so this is a guide, not navigation.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RouteService {

    private static final int SEARCH_WINDOW_MINS = 30;

    private final CrossingRepository crossingRepo;
    private final ScheduleRepository scheduleRepo;
    private final CrowdService crowd;
    private final ClosurePredictionService prediction;

    @Value("${railgate.route.avg-speed-kmph:30}")
    private double defaultSpeed;

    private record OnRoute(Crossing crossing, double offKm, double t) {}

    public RouteEstimateResponse estimate(RouteRequest r) {
        double corridor = r.corridorKm() == null ? 1.5 : Math.max(0.2, Math.min(10, r.corridorKm()));
        double speed = r.speedKmph() == null ? defaultSpeed : Math.max(5, r.speedKmph());
        int planned = r.departInMins() == null ? 0 : r.departInMins();

        // the route as a list of points: A, (via), B
        List<double[]> pts = new ArrayList<>();
        pts.add(new double[]{r.fromLat(), r.fromLng()});
        if (r.viaLat() != null && r.viaLng() != null) pts.add(new double[]{r.viaLat(), r.viaLng()});
        pts.add(new double[]{r.toLat(), r.toLng()});

        double[] segKm = new double[pts.size() - 1];
        double totalKm = 0;
        for (int i = 0; i < segKm.length; i++) {
            segKm[i] = GeoUtil.haversineKm(pts.get(i)[0], pts.get(i)[1], pts.get(i + 1)[0], pts.get(i + 1)[1]);
            totalKm += segKm[i];
        }
        double travelMins = totalKm / speed * 60.0;

        // which crossings sit along the route, and how far along each one is
        List<OnRoute> onRoute = new ArrayList<>();
        for (Crossing c : crossingRepo.findByActiveTrueOrderByNameAsc()) {
            if (c.getStatus() == Crossing.Status.MAINTENANCE) continue;
            OnRoute best = null;
            double before = 0;
            for (int i = 0; i < segKm.length; i++) {
                double[] a = pts.get(i);
                double[] b = pts.get(i + 1);
                double[] d = GeoUtil.distanceToSegment(a[0], a[1], b[0], b[1], c.getLatitude(), c.getLongitude());
                if (d[0] <= corridor && (best == null || d[0] < best.offKm())) {
                    double along = totalKm == 0 ? 0 : (before + d[1] * segKm[i]) / totalKm;
                    best = new OnRoute(c, d[0], along);
                }
                before += segKm[i];
            }
            if (best != null) onRoute.add(best);
        }
        onRoute.sort(Comparator.comparingDouble(OnRoute::t));

        LocalDateTime now = TimeUtil.now();
        Map<Long, List<Schedule>> schedules = scheduleRepo
                .findByDateExcluding(TimeUtil.today(), Schedule.Status.CANCELLED).stream()
                .collect(Collectors.groupingBy(s -> s.getCrossing().getId()));
        Map<Long, LocalDateTime[]> reported = reportedClosures(onRoute, now);

        // try departing around the planned time; prefer the option closest to what the traveller planned
        RoutePlan plannedPlan = plan(planned, now, onRoute, schedules, reported, travelMins);
        RoutePlan best = plannedPlan;
        int lo = Math.max(0, planned - SEARCH_WINDOW_MINS);
        int hi = planned + SEARCH_WINDOW_MINS;
        List<Integer> offsets = new ArrayList<>();
        for (int o = lo; o <= hi; o++) if (o != planned) offsets.add(o);
        offsets.sort(Comparator.comparingInt(o -> Math.abs(o - planned)));
        for (int o : offsets) {
            RoutePlan p = plan(o, now, onRoute, schedules, reported, travelMins);
            if (p.totalDelayMins() < best.totalDelayMins()) best = p;
        }

        int travel = (int) Math.round(travelMins);
        return new RouteEstimateResponse(Math.round(totalKm * 10) / 10.0, travel, onRoute.size(),
                plannedPlan, best, travel + plannedPlan.totalDelayMins(), travel + best.totalDelayMins(),
                advice(onRoute.size(), planned, plannedPlan, best));
    }

    /** Crossings that are closed right now because commuters (or an operator by hand) say so. */
    private Map<Long, LocalDateTime[]> reportedClosures(List<OnRoute> onRoute, LocalDateTime now) {
        Map<Long, LocalDateTime[]> out = new HashMap<>();
        if (onRoute.isEmpty()) return out;
        Map<Long, Consensus> ks = crowd.consensusFor(onRoute.stream().map(OnRoute::crossing).toList());
        for (OnRoute o : onRoute) {
            Crossing c = o.crossing();
            Consensus k = ks.get(c.getId());
            boolean closedNow = k.effective() == Crossing.Status.CLOSED && (k.community() || !c.isAutoMode());
            if (!closedNow) continue;
            LocalDateTime since = k.community() && k.since() != null ? k.since() : c.getLastStatusChange();
            LocalDateTime end = since.plusMinutes(prediction.typicalDurationMins(c));
            if (end.isBefore(now.plusMinutes(3))) end = now.plusMinutes(3); // still reported shut, so assume a few more minutes
            out.put(c.getId(), new LocalDateTime[]{since, end});
        }
        return out;
    }

    private RoutePlan plan(int offset, LocalDateTime now, List<OnRoute> onRoute,
                           Map<Long, List<Schedule>> schedules, Map<Long, LocalDateTime[]> reported,
                           double travelMins) {
        LocalDateTime depart = now.plusMinutes(offset);
        double waited = 0;
        List<RouteImpact> impacts = new ArrayList<>();

        for (OnRoute o : onRoute) {
            Crossing c = o.crossing();
            LocalDateTime eta = depart.plusSeconds(Math.round((o.t() * travelMins + waited) * 60));

            int wait = 0;
            String source = null;
            String confidence = null;
            LocalDateTime nextClose = null;

            for (Schedule s : schedules.getOrDefault(c.getId(), List.of())) {
                LocalDateTime close = s.getEstimatedCloseTime();
                LocalDateTime open = s.getEstimatedOpenTime();
                if (!eta.isBefore(close) && eta.isBefore(open)) {
                    wait = (int) Math.ceil(Duration.between(eta, open).toSeconds() / 60.0);
                    nextClose = close;
                    source = "SCHEDULE";
                    confidence = s.getConfidence();
                    break;
                }
                if (close.isAfter(eta) && (nextClose == null || close.isBefore(nextClose))) {
                    nextClose = close;
                    confidence = s.getConfidence();
                }
            }

            LocalDateTime[] w = reported.get(c.getId());
            if (w != null && !eta.isBefore(w[0]) && eta.isBefore(w[1])) {
                int reportedWait = (int) Math.ceil(Duration.between(eta, w[1]).toSeconds() / 60.0);
                if (reportedWait > wait) {
                    wait = reportedWait;
                    source = "REPORTED";
                }
            }

            waited += wait;
            impacts.add(new RouteImpact(c.getId(), c.getName(), c.getCode(), c.getStatus().name(),
                    Math.round(o.offKm() * 100) / 100.0, eta, wait, nextClose, source, confidence));
        }
        return new RoutePlan(offset, (int) Math.round(waited), impacts);
    }

    private String advice(int crossings, int planned, RoutePlan plannedPlan, RoutePlan best) {
        if (crossings == 0) return "No registered level crossings on this route.";
        if (plannedPlan.totalDelayMins() == 0) {
            return "Clear to go. No closures are expected on your way if you leave "
                    + (planned == 0 ? "now." : "in " + planned + " min.");
        }
        if (best.totalDelayMins() < plannedPlan.totalDelayMins()) {
            int diff = Math.abs(best.leaveInMins() - planned);
            String move = best.leaveInMins() < planned
                    ? "Leaving " + diff + " min earlier"
                    : "Waiting " + diff + " more min before you leave";
            return "You would lose about " + plannedPlan.totalDelayMins() + " min at the gates. "
                    + move + " cuts that to " + best.totalDelayMins() + " min.";
        }
        return "Expect to lose about " + plannedPlan.totalDelayMins() + " min at the gates. Leaving up to "
                + SEARCH_WINDOW_MINS + " min earlier or later would not help. Try a detour.";
    }
}
