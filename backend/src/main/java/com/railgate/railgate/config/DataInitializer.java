package com.railgate.railgate.config;

import com.railgate.railgate.entity.ClosureLog;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.entity.Schedule;
import com.railgate.railgate.entity.Train;
import com.railgate.railgate.entity.User;
import com.railgate.railgate.repository.ClosureLogRepository;
import com.railgate.railgate.repository.CrossingRepository;
import com.railgate.railgate.repository.ScheduleRepository;
import com.railgate.railgate.repository.TrainRepository;
import com.railgate.railgate.repository.UserRepository;
import com.railgate.railgate.service.ScheduleService;
import com.railgate.railgate.util.TimeUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * Runs on every startup. Fills an empty database with sample users, crossings and trains,
 * and (if enabled) creates today's train schedule so the gates start moving straight away.
 * Crossing coordinates are approximate sample points near the named stations, not surveyed gate positions.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepo;
    private final CrossingRepository crossingRepo;
    private final TrainRepository trainRepo;
    private final ScheduleRepository scheduleRepo;
    private final ClosureLogRepository logRepo;
    private final ScheduleService scheduleService;
    private final PasswordEncoder encoder;

    @Value("${railgate.seed.demo-schedules:true}")
    private boolean demoSchedules;

    @Value("${railgate.seed.demo-history:true}")
    private boolean demoHistory;

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepo.count() == 0) seedUsers();
        if (crossingRepo.count() == 0) seedCrossings();
        if (trainRepo.count() == 0) seedTrains();
        if (demoHistory) seedHistory();
        if (demoSchedules) seedTodaySchedules();
    }

    private void seedUsers() {
        userRepo.save(User.builder().name("Admin").email("admin@railgate.in")
                .password(encoder.encode("Admin@123")).role(User.Role.ADMIN).build());
        userRepo.save(User.builder().name("Gate Operator").email("operator@railgate.in")
                .password(encoder.encode("Operator@123")).role(User.Role.OPERATOR).build());
        userRepo.save(User.builder().name("Demo Commuter").email("user@railgate.in")
                .password(encoder.encode("User@123")).role(User.Role.USER).build());
        log.info("Seeded demo accounts: admin@railgate.in / operator@railgate.in / user@railgate.in");
    }

    private void seedCrossings() {
        User operator = userRepo.findByEmail("operator@railgate.in").orElse(null);
        List<Crossing> list = List.of(
            c("Sector 18 Level Crossing", "NDA-18", "Noida", "Uttar Pradesh", "NH-24", 28.5672, 77.3215, 8),
            c("Golf Course Road Crossing", "GGN-GC", "Gurugram", "Haryana", "NH-48", 28.4595, 77.0266, 10),
            c("Andheri East Crossing", "MUM-AE", "Mumbai", "Maharashtra", null, 19.1136, 72.8697, 7),
            c("Howrah Approach Crossing", "KOL-HW", "Kolkata", "West Bengal", "NH-12", 22.5851, 88.3468, 12),
            c("Guindy Industrial Crossing", "CHN-GI", "Chennai", "Tamil Nadu", null, 13.0067, 80.2206, 9),
            c("Kanpur Central Crossing", "KNP-CN", "Kanpur", "Uttar Pradesh", "NH-19", 26.4499, 80.3319, 8),
            c("Pune Station East Gate", "PNE-EG", "Pune", "Maharashtra", "NH-65", 18.5204, 73.8567, 11),
            c("Kalupur Crossing", "AMD-KP", "Ahmedabad", "Gujarat", "NH-47", 23.0225, 72.5714, 8),
            c("Charbagh Crossing", "LKO-CB", "Lucknow", "Uttar Pradesh", null, 26.8315, 80.9225, 9),
            c("Jaipur Junction Gate", "JP-JN", "Jaipur", "Rajasthan", "NH-48", 26.9196, 75.7878, 8),
            c("Habibganj Crossing", "BPL-HB", "Bhopal", "Madhya Pradesh", null, 23.2674, 77.4119, 10),
            c("Patna Junction Crossing", "PNBE-JN", "Patna", "Bihar", "NH-22", 25.6045, 85.1376, 11)
        );
        for (int i = 0; i < list.size(); i++) {
            if (operator != null && i < 3) list.get(i).setOperator(operator);
        }
        crossingRepo.saveAll(list);
    }

    private Crossing c(String name, String code, String city, String state, String hwy,
                       double lat, double lng, int avg) {
        return Crossing.builder().name(name).code(code).city(city).state(state).highway(hwy)
                .latitude(lat).longitude(lng).avgClosureDurationMins(avg).build();
    }

    private void seedTrains() {
        trainRepo.saveAll(List.of(
            t("12301", "Howrah Rajdhani Express", "New Delhi", "Howrah"),
            t("12951", "Mumbai Rajdhani Express", "New Delhi", "Mumbai Central"),
            t("12621", "Tamil Nadu Express", "New Delhi", "Chennai Central"),
            t("12423", "Dibrugarh Rajdhani", "New Delhi", "Dibrugarh"),
            t("12002", "Bhopal Shatabdi", "New Delhi", "Habibganj"),
            t("12019", "Howrah Shatabdi", "Ranchi", "Howrah"),
            t("12559", "Shiv Ganga Express", "New Delhi", "Varanasi"),
            t("11057", "Amritsar Express", "Mumbai CST", "Amritsar")
        ));
    }

    private Train t(String no, String name, String from, String to) {
        return Train.builder().trainNumber(no).trainName(name).fromStation(from).toStation(to).build();
    }

    /**
     * SYNTHETIC history: 14 days of past closures and train delays, so the prediction engine has patterns
     * to learn from on a fresh install (closures run about 3 min longer in the 8-10 and 18-20 rush hours).
     * It is invented demo data. Switch it off with railgate.seed.demo-history=false for real data.
     */
    private void seedHistory() {
        if (logRepo.count() > 0) return;
        List<Crossing> crossings = crossingRepo.findByActiveTrueOrderByNameAsc();
        List<Train> trains = trainRepo.findByActiveTrueOrderByTrainNumberAsc();
        if (crossings.isEmpty() || trains.isEmpty()) return;

        LocalDate today = TimeUtil.today();
        int[] hours = {8, 9, 13, 18, 19};
        List<ClosureLog> logs = new ArrayList<>();
        List<Schedule> past = new ArrayList<>();

        for (int i = 0; i < crossings.size(); i++) {
            Crossing c = crossings.get(i);
            for (int d = 1; d <= 14; d++) {
                LocalDate day = today.minusDays(d);
                for (int k = 0; k < hours.length; k++) {
                    int h = hours[k];
                    boolean rush = h == 8 || h == 9 || h == 18 || h == 19;
                    int duration = Math.max(3, c.getAvgClosureDurationMins() + (rush ? 3 : 0) + ((i + d + h) % 3 - 1));
                    LocalDateTime closed = day.atTime(h, (i * 7 + d * 3 + k * 11) % 50);

                    logs.add(ClosureLog.builder().crossing(c)
                            .closedAt(closed).openedAt(closed.plusMinutes(duration)).durationMins(duration)
                            .source(k == 3 ? ClosureLog.Source.MANUAL : ClosureLog.Source.SCHEDULE).build());

                    int delay = ((d + k + i) % 4 == 0) ? 4 + (i % 4) : 0;
                    past.add(Schedule.builder()
                            .train(trains.get((i + k) % trains.size())).crossing(c)
                            .scheduleDate(day).scheduledTime(closed.toLocalTime().plusMinutes(3))
                            .delayMins(delay)
                            .expectedArrival(closed.plusMinutes(3 + delay))
                            .estimatedCloseTime(closed).estimatedOpenTime(closed.plusMinutes(duration))
                            .predictedDurationMins(duration)
                            .status(Schedule.Status.COMPLETED).build());
                }
            }
        }
        logRepo.saveAll(logs);
        scheduleRepo.saveAll(past);
        log.info("Seeded {} synthetic past closures and {} past train passes (demo history)", logs.size(), past.size());
    }

    /** Builds a timetable around "now" so a fresh install shows gates closing within minutes. */
    private void seedTodaySchedules() {
        LocalDate today = TimeUtil.today();
        if (!scheduleRepo.findByDateExcluding(today, Schedule.Status.CANCELLED).isEmpty()) return;

        List<Crossing> crossings = crossingRepo.findByActiveTrueOrderByNameAsc();
        List<Train> trains = trainRepo.findByActiveTrueOrderByTrainNumberAsc();
        if (crossings.isEmpty() || trains.isEmpty()) return;

        LocalDateTime now = TimeUtil.now().truncatedTo(ChronoUnit.MINUTES);
        int[] offsets = {-25, 6, 38, 75, 130};
        for (int i = 0; i < crossings.size(); i++) {
            for (int k = 0; k < offsets.length; k++) {
                LocalDateTime at = now.plusMinutes(offsets[k] + i * 3L);
                Train train = trains.get((i + k) % trains.size());
                int delay = ((i + k) % 5 == 0) ? 7 : 0;
                scheduleRepo.save(scheduleService.build(train, crossings.get(i),
                        at.toLocalDate(), at.toLocalTime(), delay));
            }
        }
        log.info("Created today's demo train schedule for {} crossings", crossings.size());
    }
}
