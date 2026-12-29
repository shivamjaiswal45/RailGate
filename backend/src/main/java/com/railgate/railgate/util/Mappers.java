package com.railgate.railgate.util;

import com.railgate.railgate.dto.Dtos.*;
import com.railgate.railgate.entity.*;
import com.railgate.railgate.service.Consensus;

/** Entity -> DTO. Call inside a transaction (lazy fields are touched). */
public final class Mappers {
    private Mappers() {}

    /** Official status only (no commuter consensus applied). */
    public static CrossingResponse crossing(Crossing c) {
        return crossingWith(c, null);
    }

    public static CrossingResponse crossingWith(Crossing c, Consensus k) {
        Consensus kk = k == null ? Consensus.official(c) : k;
        User op = c.getOperator();
        return new CrossingResponse(c.getId(), c.getName(), c.getCode(), c.getCity(), c.getState(),
                c.getHighway(), c.getLatitude(), c.getLongitude(),
                kk.effective().name(), c.getStatus().name(), kk.source(), kk.support(), kk.confidence(),
                c.getStatusNote(), c.getAvgClosureDurationMins(), c.isAutoMode(),
                c.getLastStatusChange(), c.isActive(),
                op == null ? null : op.getId(), op == null ? null : op.getName());
    }

    public static TrainResponse train(Train t) {
        return new TrainResponse(t.getId(), t.getTrainNumber(), t.getTrainName(),
                t.getFromStation(), t.getToStation(), t.isActive());
    }

    public static ScheduleResponse schedule(Schedule s) {
        Train t = s.getTrain();
        Crossing c = s.getCrossing();
        return new ScheduleResponse(s.getId(), t.getId(), t.getTrainNumber(), t.getTrainName(),
                c.getId(), c.getName(), c.getCode(), s.getScheduleDate(), s.getScheduledTime(),
                s.getDelayMins(), s.getExpectedArrival(), s.getEstimatedCloseTime(), s.getEstimatedOpenTime(),
                s.getPredictedDurationMins(), s.getConfidence(), s.getBasis(), s.getStatus().name());
    }

    public static UserResponse user(User u) {
        return new UserResponse(u.getId(), u.getName(), u.getEmail(), u.getRole().name(),
                u.isActive(), u.getCreatedAt());
    }

    public static NotificationResponse notification(Notification n) {
        Crossing c = n.getCrossing();
        return new NotificationResponse(n.getId(), n.getMessage(), n.isSeen(),
                c == null ? null : c.getId(), c == null ? null : c.getName(), n.getCreatedAt());
    }

    public static ClosureLogResponse closureLog(ClosureLog l) {
        return new ClosureLogResponse(l.getId(), l.getClosedAt(), l.getOpenedAt(), l.getDurationMins(),
                l.getSource() == null ? null : l.getSource().name());
    }
}
