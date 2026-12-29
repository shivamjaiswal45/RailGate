package com.railgate.railgate.util;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

/** All schedule logic runs in Indian Standard Time, whatever the server's own zone is. */
public final class TimeUtil {
    public static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

    private TimeUtil() {}

    public static LocalDateTime now() { return LocalDateTime.now(ZONE); }

    public static LocalDate today() { return LocalDate.now(ZONE); }
}
