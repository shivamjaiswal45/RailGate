package com.railgate.railgate.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "subscriptions",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "crossing_id"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Subscription {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "crossing_id")
    private Crossing crossing;

    /** Alert the user this many minutes before the gate closes. */
    @Builder.Default
    private int alertBeforeMins = 10;
}
