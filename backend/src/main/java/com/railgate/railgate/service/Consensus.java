package com.railgate.railgate.service;

import com.railgate.railgate.entity.Crossing;

import java.time.LocalDateTime;

/**
 * What a crossing's status should be believed to be right now.
 *
 * @param effective  the status commuters should trust
 * @param source     SCHEDULE, OPERATOR (set by hand) or COMMUNITY (verified by commuters)
 * @param support    weighted number of commuters backing the effective status
 * @param confidence LOW / MEDIUM / HIGH for COMMUNITY, otherwise null
 * @param since      when commuters first reported it (COMMUNITY only)
 */
public record Consensus(Crossing.Status effective, String source, int support,
                        String confidence, LocalDateTime since) {

    public static Consensus official(Crossing c) {
        return new Consensus(c.getStatus(), c.isAutoMode() ? "SCHEDULE" : "OPERATOR", 0, null, null);
    }

    public boolean community() {
        return "COMMUNITY".equals(source);
    }
}
