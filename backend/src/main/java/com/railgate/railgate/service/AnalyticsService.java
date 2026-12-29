package com.railgate.railgate.service;

import com.railgate.railgate.dto.Dtos.*;
import com.railgate.railgate.entity.ClosureLog;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.entity.User;
import com.railgate.railgate.exception.ApiException;
import com.railgate.railgate.repository.*;
import com.railgate.railgate.util.Mappers;
import com.railgate.railgate.util.TimeUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AnalyticsService {

    private final CrossingRepository crossingRepo;
    private final ClosureLogRepository logRepo;
    private final ScheduleRepository scheduleRepo;
    private final SubscriptionRepository subscriptionRepo;
    private final StatusReportRepository reportRepo;
    private final TrainRepository trainRepo;
    private final UserRepository userRepo;
    private final AccessService access;

    @Value("${railgate.analytics.vehicles-per-minute:10}")
    private double vehiclesPerMinute;

    public AnalyticsResponse forCrossing(Long id, String email) {
        Crossing c = crossingRepo.findById(id).orElseThrow(() -> ApiException.notFound("Crossing not found"));
        access.assertCanManage(email, c);

        LocalDateTime now = TimeUtil.now();
        LocalDateTime startOfToday = TimeUtil.today().atStartOfDay();
        LocalDateTime weekAgo = now.minusDays(7);
        List<ClosureLog> month = logRepo.findByCrossingIdAndClosedAtAfterOrderByClosedAtDesc(id, now.minusDays(30));

        long today = month.stream().filter(l -> !l.getClosedAt().isBefore(startOfToday)).count();
        long week = month.stream().filter(l -> !l.getClosedAt().isBefore(weekAgo)).count();

        double avgActual = month.stream().filter(l -> l.getDurationMins() != null)
                .mapToInt(ClosureLog::getDurationMins).average().orElse(0);

        int[] byHour = new int[24];
        for (ClosureLog l : month) byHour[l.getClosedAt().getHour()]++;

        long weekMinutes = month.stream()
                .filter(l -> !l.getClosedAt().isBefore(weekAgo) && l.getDurationMins() != null)
                .mapToLong(ClosureLog::getDurationMins).sum();

        long delayed = scheduleRepo.countByCrossingIdAndScheduleDateGreaterThanEqualAndDelayMinsGreaterThan(
                id, TimeUtil.today().minusDays(30), 0);

        List<ClosureLogResponse> recent = logRepo.findTop20ByCrossingIdOrderByClosedAtDesc(id)
                .stream().map(Mappers::closureLog).toList();

        return new AnalyticsResponse(c.getId(), c.getName(), today, week, month.size(),
                Math.round(avgActual * 10) / 10.0, c.getAvgClosureDurationMins(), byHour, delayed,
                weekMinutes, Math.round(weekMinutes * vehiclesPerMinute),
                subscriptionRepo.countByCrossingId(id), recent);
    }

    public DashboardResponse dashboard() {
        LocalDateTime since = TimeUtil.now().minusDays(30);
        Map<Long, List<ClosureLog>> byCrossing = logRepo.findSinceFetch(since).stream()
                .collect(Collectors.groupingBy(l -> l.getCrossing().getId()));

        List<TopCrossing> top = byCrossing.values().stream()
                .map(list -> {
                    Crossing c = list.get(0).getCrossing();
                    double avg = list.stream().filter(l -> l.getDurationMins() != null)
                            .mapToInt(ClosureLog::getDurationMins).average().orElse(0);
                    return new TopCrossing(c.getId(), c.getName(), c.getCode(), list.size(),
                            Math.round(avg * 10) / 10.0);
                })
                .sorted(Comparator.comparingLong(TopCrossing::closures).reversed())
                .limit(5).toList();

        List<CrossingResponse> noOperator = crossingRepo.findByActiveTrueAndOperatorIsNullOrderByNameAsc()
                .stream().map(Mappers::crossing).toList();

        LocalDate today = TimeUtil.today();
        Map<LocalDate, Long> signups = userRepo.findAll().stream()
                .filter(u -> u.getCreatedAt() != null && !u.getCreatedAt().toLocalDate().isBefore(today.minusDays(13)))
                .collect(Collectors.groupingBy(u -> u.getCreatedAt().toLocalDate(), Collectors.counting()));
        List<DailyCount> growth = new ArrayList<>();
        for (int i = 13; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            growth.add(new DailyCount(d.toString(), signups.getOrDefault(d, 0L)));
        }

        return new DashboardResponse(crossingRepo.countByActiveTrue(), trainRepo.countByActiveTrue(),
                userRepo.count(), userRepo.countByRole(User.Role.OPERATOR),
                crossingRepo.countByActiveTrueAndStatus(Crossing.Status.CLOSED),
                reportRepo.countByResolvedFalseAndCreatedAtAfter(TimeUtil.now().minusMinutes(60)), top, noOperator, growth);
    }

    public String closuresCsv() {
        StringBuilder sb = new StringBuilder("crossing_code,crossing_name,closed_at,opened_at,duration_mins,source\n");
        for (ClosureLog l : logRepo.findSinceFetch(TimeUtil.now().minusDays(30))) {
            sb.append(csv(l.getCrossing().getCode())).append(',')
              .append(csv(l.getCrossing().getName())).append(',')
              .append(l.getClosedAt()).append(',')
              .append(l.getOpenedAt() == null ? "" : l.getOpenedAt()).append(',')
              .append(l.getDurationMins() == null ? "" : l.getDurationMins()).append(',')
              .append(l.getSource() == null ? "" : l.getSource()).append('\n');
        }
        return sb.toString();
    }

    private static String csv(String s) {
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}
