package com.railgate.railgate.service;

import com.railgate.railgate.dto.Dtos.*;
import com.railgate.railgate.entity.ClosureLog;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.entity.Schedule;
import com.railgate.railgate.entity.User;
import com.railgate.railgate.exception.ApiException;
import com.railgate.railgate.repository.ClosureLogRepository;
import com.railgate.railgate.repository.CrossingRepository;
import com.railgate.railgate.repository.ScheduleRepository;
import com.railgate.railgate.repository.SubscriptionRepository;
import com.railgate.railgate.repository.UserRepository;
import com.railgate.railgate.util.GeoUtil;
import com.railgate.railgate.util.Mappers;
import com.railgate.railgate.util.TimeUtil;
import com.railgate.railgate.websocket.BroadcastService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CrossingService {

    private final CrossingRepository crossingRepo;
    private final ScheduleRepository scheduleRepo;
    private final ClosureLogRepository logRepo;
    private final SubscriptionRepository subscriptionRepo;
    private final UserRepository userRepo;
    private final AccessService access;
    private final CrossingStatusService statusService;
    private final CrowdService crowd;
    private final BroadcastService broadcast;

    /** Turns crossings into responses carrying the commuter-verified status where there is one. */
    private List<CrossingResponse> respond(List<Crossing> crossings) {
        Map<Long, Consensus> ks = crowd.consensusFor(crossings);
        return crossings.stream().map(c -> Mappers.crossingWith(c, ks.get(c.getId()))).toList();
    }

    public List<CrossingResponse> list() {
        return respond(crossingRepo.findByActiveTrueOrderByNameAsc());
    }

    public CrossingDetailResponse detail(Long id) {
        Crossing c = find(id);
        LocalDate today = TimeUtil.today();
        List<ScheduleResponse> schedules = scheduleRepo
                .findByCrossingAndDate(id, today, Schedule.Status.CANCELLED)
                .stream().map(Mappers::schedule).toList();
        long closuresToday = logRepo.countByCrossingIdAndClosedAtAfter(id, today.atStartOfDay());
        return new CrossingDetailResponse(Mappers.crossingWith(c, crowd.consensusFor(c)), schedules,
                closuresToday, subscriptionRepo.countByCrossingId(id));
    }

    public List<CrossingResponse> nearby(double lat, double lng, double radiusKm) {
        List<Crossing> close = crossingRepo.findByActiveTrueOrderByNameAsc().stream()
                .filter(c -> GeoUtil.haversineKm(lat, lng, c.getLatitude(), c.getLongitude()) <= radiusKm)
                .toList();
        return respond(close);
    }

    /** Admin sees every crossing, an operator sees the ones assigned to them. */
    public List<CrossingResponse> managedBy(String email) {
        User u = access.currentUser(email);
        List<Crossing> list = u.getRole() == User.Role.ADMIN
                ? crossingRepo.findByActiveTrueOrderByNameAsc()
                : crossingRepo.findByActiveTrueAndOperatorIdOrderByNameAsc(u.getId());
        return respond(list);
    }

    @Transactional
    public CrossingResponse create(CrossingRequest r) {
        String code = r.code().trim().toUpperCase();
        if (crossingRepo.existsByCode(code)) {
            throw ApiException.conflict("A crossing with code " + code + " already exists");
        }
        Crossing c = crossingRepo.save(Crossing.builder()
                .name(r.name().trim()).code(code).city(r.city().trim()).state(r.state().trim())
                .highway(blankToNull(r.highway()))
                .latitude(r.latitude()).longitude(r.longitude())
                .avgClosureDurationMins(r.avgClosureDurationMins() == null ? 8 : r.avgClosureDurationMins())
                .build());
        return Mappers.crossing(c);
    }

    @Transactional
    public CrossingResponse update(Long id, CrossingRequest r) {
        Crossing c = find(id);
        c.setName(r.name().trim());
        c.setCity(r.city().trim());
        c.setState(r.state().trim());
        c.setHighway(blankToNull(r.highway()));
        c.setLatitude(r.latitude());
        c.setLongitude(r.longitude());
        if (r.avgClosureDurationMins() != null) c.setAvgClosureDurationMins(r.avgClosureDurationMins());
        return Mappers.crossing(c);
    }

    @Transactional
    public void deactivate(Long id) {
        find(id).setActive(false);
    }

    @Transactional
    public CrossingResponse setStatus(Long id, StatusRequest r, String email) {
        Crossing c = find(id);
        access.assertCanManage(email, c);

        if (Boolean.TRUE.equals(r.autoMode())) {
            // hand control back to the schedule engine; it reconciles within one tick
            c.setAutoMode(true);
            c.setStatusNote(null);
            crossingRepo.save(c);
            Consensus k = crowd.consensusFor(c);
            broadcast.gate(c, k);
            return Mappers.crossingWith(c, k);
        }
        if (r.status() == null) throw ApiException.badRequest("Choose a status");
        c.setAutoMode(false);
        statusService.apply(c, r.status(), blankToNull(r.note()), ClosureLog.Source.MANUAL);
        return Mappers.crossingWith(c, crowd.consensusFor(c));
    }

    @Transactional
    public CrossingResponse assignOperator(Long id, Long userId) {
        Crossing c = find(id);
        if (userId == null) {
            c.setOperator(null);
        } else {
            User u = userRepo.findById(userId).orElseThrow(() -> ApiException.notFound("User not found"));
            if (u.getRole() == User.Role.USER) {
                throw ApiException.badRequest("Make this person an operator first (Users tab)");
            }
            c.setOperator(u);
        }
        return Mappers.crossing(c);
    }

    private Crossing find(Long id) {
        return crossingRepo.findById(id).orElseThrow(() -> ApiException.notFound("Crossing not found"));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
