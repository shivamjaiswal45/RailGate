package com.railgate.railgate.service;

import com.railgate.railgate.dto.Dtos.ScheduleRequest;
import com.railgate.railgate.dto.Dtos.ScheduleResponse;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.entity.Schedule;
import com.railgate.railgate.entity.Train;
import com.railgate.railgate.exception.ApiException;
import com.railgate.railgate.repository.CrossingRepository;
import com.railgate.railgate.repository.ScheduleRepository;
import com.railgate.railgate.repository.TrainRepository;
import com.railgate.railgate.util.Mappers;
import com.railgate.railgate.util.TimeUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ScheduleService {

    private final ScheduleRepository scheduleRepo;
    private final TrainRepository trainRepo;
    private final CrossingRepository crossingRepo;
    private final AccessService access;
    private final NotificationService notifications;
    private final ClosurePredictionService prediction;

    public List<ScheduleResponse> forDate(LocalDate date) {
        LocalDate d = date == null ? TimeUtil.today() : date;
        return scheduleRepo.findByDateExcluding(d, Schedule.Status.CANCELLED)
                .stream().map(Mappers::schedule).toList();
    }

    public List<ScheduleResponse> forCrossing(Long crossingId, LocalDate date) {
        LocalDate d = date == null ? TimeUtil.today() : date;
        return scheduleRepo.findByCrossingAndDate(crossingId, d, Schedule.Status.CANCELLED)
                .stream().map(Mappers::schedule).toList();
    }

    /**
     * Builds a train pass from just the timetable time. The prediction engine works out the expected
     * arrival, the closure window and how confident it is: nobody types close/open times by hand.
     */
    public Schedule build(Train train, Crossing crossing, LocalDate date, LocalTime time, int delayMins) {
        Schedule s = Schedule.builder()
                .train(train).crossing(crossing)
                .scheduleDate(date).scheduledTime(time).delayMins(delayMins)
                .build();
        prediction.apply(s);
        return s;
    }

    @Transactional
    public ScheduleResponse create(ScheduleRequest r, String email) {
        Train train = trainRepo.findById(r.trainId())
                .orElseThrow(() -> ApiException.notFound("Train not found"));
        Crossing crossing = crossingRepo.findById(r.crossingId())
                .orElseThrow(() -> ApiException.notFound("Crossing not found"));
        access.assertCanManage(email, crossing);
        Schedule s = scheduleRepo.save(build(train, crossing, r.date(), r.scheduledTime(), 0));
        return Mappers.schedule(s);
    }

    @Transactional
    public ScheduleResponse delay(Long id, int mins, String email) {
        Schedule s = find(id);
        Crossing c = s.getCrossing();
        access.assertCanManage(email, c);
        if (s.getStatus() == Schedule.Status.COMPLETED || s.getStatus() == Schedule.Status.CANCELLED) {
            throw ApiException.badRequest("This train has already passed or was cancelled");
        }
        s.setDelayMins(mins);
        prediction.apply(s); // recalculate arrival and the whole closure window

        if (mins > 0) {
            notifications.notifySubscribers(c, "Train " + s.getTrain().getTrainNumber() + " is running "
                    + mins + " min late at " + c.getName() + ". The gate is now expected to shut around "
                    + s.getEstimatedCloseTime().format(DateTimeFormatter.ofPattern("hh:mm a")) + ".");
        }
        return Mappers.schedule(s);
    }

    @Transactional
    public void cancel(Long id, String email) {
        Schedule s = find(id);
        access.assertCanManage(email, s.getCrossing());
        s.setStatus(Schedule.Status.CANCELLED);
    }

    private Schedule find(Long id) {
        return scheduleRepo.findById(id).orElseThrow(() -> ApiException.notFound("Schedule not found"));
    }
}
