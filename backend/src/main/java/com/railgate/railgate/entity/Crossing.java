package com.railgate.railgate.entity;

import com.railgate.railgate.util.TimeUtil;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "crossings")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Crossing {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true, length = 30)
    private String code;

    @Column(nullable = false)
    private String city;

    @Column(nullable = false)
    private String state;

    private String highway;

    @Column(nullable = false)
    private Double latitude;

    @Column(nullable = false)
    private Double longitude;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private Status status = Status.OPEN;

    private String statusNote;

    /** How long the gate usually stays shut for one train. */
    @Builder.Default
    private int avgClosureDurationMins = 8;

    /** true = status follows the train schedule, false = an operator set it by hand. */
    @Builder.Default
    private boolean autoMode = true;

    private LocalDateTime lastStatusChange;

    @Builder.Default
    private boolean active = true;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "operator_id")
    private User operator;

    @Column(updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        LocalDateTime n = TimeUtil.now();
        if (createdAt == null) createdAt = n;
        if (lastStatusChange == null) lastStatusChange = n;
    }

    public enum Status { OPEN, CLOSING_SOON, CLOSED, MAINTENANCE }
}
