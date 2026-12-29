package com.railgate.railgate.entity;

import com.railgate.railgate.util.TimeUtil;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "notifications", indexes = @Index(name = "idx_notif_user_ref", columnList = "user_id, ref_key"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "crossing_id")
    private Crossing crossing;

    @Column(nullable = false, length = 500)
    private String message;

    @Builder.Default
    private boolean seen = false;

    /** Stops the same alert being sent twice to the same person. */
    @Column(length = 120)
    private String refKey;

    @Column(updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() { if (createdAt == null) createdAt = TimeUtil.now(); }
}
