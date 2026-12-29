package com.railgate.railgate.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** One real closure of a gate. This history is what the prediction engine learns its averages from. */
@Entity
@Table(name = "closure_logs")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ClosureLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "crossing_id")
    private Crossing crossing;

    @Column(nullable = false)
    private LocalDateTime closedAt;

    private LocalDateTime openedAt;

    private Integer durationMins;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private Source source;

    /** SCHEDULE = the engine closed it, MANUAL = an operator did, CROWD = commuters reported a closure the system missed. */
    public enum Source { SCHEDULE, MANUAL, CROWD }
}
