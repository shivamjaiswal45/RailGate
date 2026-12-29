package com.railgate.railgate.entity;

import com.railgate.railgate.util.TimeUtil;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * A commuter's claim about what the gate is really doing right now.
 * If it differs from the displayed status it is a correction; if it matches it is a confirmation.
 * Other users then verify or dispute the report (see ReportVote).
 */
@Entity
@Table(name = "status_reports",
        indexes = @Index(name = "idx_report_crossing_created", columnList = "crossing_id, created_at"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class StatusReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "crossing_id")
    private Crossing crossing;

    /** What the commuter says the gate is doing. */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Crossing.Status reportedStatus;

    /** What RailGate was showing when they reported. */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Crossing.Status displayedStatus;

    private String reason;

    /** Dismissed by an operator or admin. */
    @Builder.Default
    private boolean resolved = false;

    /** Time of the (latest) report. A commuter re-reporting moves this forward. */
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() { if (createdAt == null) createdAt = TimeUtil.now(); }
}
