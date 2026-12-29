package com.railgate.railgate.repository;

import com.railgate.railgate.entity.Schedule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface ScheduleRepository extends JpaRepository<Schedule, Long> {

    @Query("select s from Schedule s join fetch s.train join fetch s.crossing " +
           "where s.scheduleDate = :date and s.status <> :excluded order by s.estimatedCloseTime")
    List<Schedule> findByDateExcluding(@Param("date") LocalDate date,
                                       @Param("excluded") Schedule.Status excluded);

    @Query("select s from Schedule s join fetch s.train join fetch s.crossing " +
           "where s.crossing.id = :crossingId and s.scheduleDate = :date and s.status <> :excluded " +
           "order by s.estimatedCloseTime")
    List<Schedule> findByCrossingAndDate(@Param("crossingId") Long crossingId,
                                         @Param("date") LocalDate date,
                                         @Param("excluded") Schedule.Status excluded);

    /** Schedules the gate engine still has to track. */
    @Query("select s from Schedule s join fetch s.train join fetch s.crossing " +
           "where s.scheduleDate >= :since and s.status in :statuses order by s.estimatedCloseTime")
    List<Schedule> findLive(@Param("since") LocalDate since,
                            @Param("statuses") Collection<Schedule.Status> statuses);

    /** A train's past passes at one crossing: used to learn how late it usually runs there. */
    List<Schedule> findByTrainIdAndCrossingIdAndScheduleDateBetween(
            Long trainId, Long crossingId, LocalDate from, LocalDate to);

    long countByCrossingIdAndScheduleDateGreaterThanEqualAndDelayMinsGreaterThan(
            Long crossingId, LocalDate since, int mins);
}
