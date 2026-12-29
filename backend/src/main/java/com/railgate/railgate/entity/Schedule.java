package com.railgate.railgate.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/**
 * One train passing one crossing on one day.
 * The close / reopen times are ESTIMATES produced by the prediction engine, not live gate signals.
 */
@Entity
@Table(name = "schedules")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Schedule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "train_id")
    private Train train;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "crossing_id")
    private Crossing crossing;

    @Column(nullable = false)
    private LocalDate scheduleDate;

    /** Timetable time at the crossing, before any delay. */
    @Column(nullable = false)
    private LocalTime scheduledTime;

    /** Delay an operator entered. 0 means "none reported"; the engine then uses the train's usual lateness. */
    @Builder.Default
    private int delayMins = 0;

    /** When the engine expects the train at the crossing (timetable + known or typical delay). */
    private LocalDateTime expectedArrival;

    /** Estimated moment the gate shuts. */
    private LocalDateTime estimatedCloseTime;

    /** Estimated moment the gate reopens (close time + predicted closure duration). */
    private LocalDateTime estimatedOpenTime;

    /** Predicted minutes the gate stays shut. */
    @Builder.Default
    private int predictedDurationMins = 0;

    /** LOW / MEDIUM / HIGH, depending on how much history backs the estimate. */
    @Column(length = 10)
    private String confidence;

    /** Plain-English reason for the estimate, shown to commuters. */
    @Column(length = 400)
    private String basis;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private Status status = Status.UPCOMING;

    public enum Status { UPCOMING, ACTIVE, COMPLETED, CANCELLED }
}
