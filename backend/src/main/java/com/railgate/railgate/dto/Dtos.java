package com.railgate.railgate.dto;

import com.railgate.railgate.entity.Crossing;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

/** Every request and response shape lives here, so controllers never expose entities. */
public final class Dtos {
    private Dtos() {}

    // ======================= requests =======================
    public record RegisterRequest(@NotBlank String name,
                                  @NotBlank @Email String email,
                                  @NotBlank @Size(min = 6, max = 72) String password) {}

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}

    public record RefreshRequest(@NotBlank String refreshToken) {}

    public record ChangePasswordRequest(@NotBlank String oldPassword,
                                        @NotBlank @Size(min = 6, max = 72) String newPassword) {}

    public record CrossingRequest(@NotBlank String name, @NotBlank String code,
                                  @NotBlank String city, @NotBlank String state, String highway,
                                  @NotNull Double latitude, @NotNull Double longitude,
                                  @Min(1) @Max(120) Integer avgClosureDurationMins) {}

    /** Either set a status by hand, or pass autoMode=true to hand control back to the schedule. */
    public record StatusRequest(Crossing.Status status, String note, Boolean autoMode) {}

    public record TrainRequest(@NotBlank String trainNumber, @NotBlank String trainName,
                               @NotBlank String fromStation, @NotBlank String toStation) {}

    public record ScheduleRequest(@NotNull Long trainId, @NotNull Long crossingId,
                                  @NotNull LocalDate date, @NotNull LocalTime scheduledTime) {}

    public record DelayRequest(@NotNull @Min(0) @Max(600) Integer delayMins) {}

    /** "This is what the gate is really doing." Choosing the displayed status confirms it. */
    public record ReportRequest(@NotNull Long crossingId, @NotNull Crossing.Status reportedStatus,
                                @Size(max = 250) String reason) {}

    /** agree = true verifies someone's report, false disputes it. */
    public record VoteRequest(@NotNull Boolean agree) {}

    public record SubscribeRequest(@Min(1) @Max(60) Integer alertBeforeMins) {}

    public record AssignOperatorRequest(Long userId) {}

    public record RoleRequest(@NotBlank String role) {}

    public record ActiveRequest(@NotNull Boolean active) {}

    /** viaLat/viaLng turn the route into A -> via -> B so a detour can be compared with the direct way. */
    public record RouteRequest(@NotNull Double fromLat, @NotNull Double fromLng,
                               @NotNull Double toLat, @NotNull Double toLng,
                               Double viaLat, Double viaLng,
                               @Min(0) @Max(240) Integer departInMins,
                               Double corridorKm, Double speedKmph) {}

    // ======================= responses =======================
    public record AuthResponse(Long id, String name, String email, String role,
                               String token, String refreshToken) {}

    public record UserResponse(Long id, String name, String email, String role,
                               boolean active, LocalDateTime createdAt) {}

    /**
     * status is what commuters should believe right now. It is the official status unless enough
     * commuters have verified a different one (statusSource = COMMUNITY).
     */
    public record CrossingResponse(Long id, String name, String code, String city, String state,
                                   String highway, Double latitude, Double longitude,
                                   String status, String officialStatus, String statusSource,
                                   int crowdSupport, String crowdConfidence,
                                   String statusNote, int avgClosureDurationMins, boolean autoMode,
                                   LocalDateTime lastStatusChange, boolean active,
                                   Long operatorId, String operatorName) {}

    public record TrainResponse(Long id, String trainNumber, String trainName,
                                String fromStation, String toStation, boolean active) {}

    /** The close/reopen times are estimates. confidence and basis explain how good they are. */
    public record ScheduleResponse(Long id, Long trainId, String trainNumber, String trainName,
                                   Long crossingId, String crossingName, String crossingCode,
                                   LocalDate date, LocalTime scheduledTime, int delayMins,
                                   LocalDateTime expectedArrival,
                                   LocalDateTime estimatedCloseTime, LocalDateTime estimatedOpenTime,
                                   int predictedDurationMins, String confidence, String basis,
                                   String status) {}

    public record CrossingDetailResponse(CrossingResponse crossing, List<ScheduleResponse> schedules,
                                         long closuresToday, long subscribers) {}

    public record SubscriptionResponse(Long id, CrossingResponse crossing, int alertBeforeMins) {}

    public record NotificationResponse(Long id, String message, boolean seen,
                                       Long crossingId, String crossingName, LocalDateTime createdAt) {}

    public record ReportResponse(Long id, Long crossingId, String reportedStatus, String displayedStatus,
                                 String reason, String userName, boolean mine,
                                 int agree, int disagree, String myVote, LocalDateTime createdAt) {}

    /** Pushed over the WebSocket whenever a gate, or the commuter consensus about it, changes. */
    public record GateEvent(Long crossingId, String name, String code, String status,
                            String officialStatus, String source, int support,
                            String note, boolean autoMode, String lastStatusChange) {}

    /** Personal alert pushed over the WebSocket (timestamp as plain ISO string). */
    public record AlertEvent(Long id, String message, Long crossingId, String crossingName, String createdAt) {}

    public record ClosureLogResponse(Long id, LocalDateTime closedAt, LocalDateTime openedAt,
                                     Integer durationMins, String source) {}

    public record AnalyticsResponse(Long crossingId, String crossingName,
                                    long closuresToday, long closuresWeek, long closuresMonth,
                                    double avgActualDurationMins, int avgEstimatedDurationMins,
                                    int[] closuresByHour, long delayedTrainsMonth,
                                    long totalClosedMinutesWeek, long estimatedVehiclesDelayedWeek,
                                    long subscribers, List<ClosureLogResponse> recent) {}

    public record TopCrossing(Long id, String name, String code, long closures, double avgDurationMins) {}

    public record DailyCount(String date, long count) {}

    public record DashboardResponse(long crossings, long trains, long users, long operators,
                                    long currentlyClosed, long openReports,
                                    List<TopCrossing> mostDisrupted,
                                    List<CrossingResponse> withoutOperator,
                                    List<DailyCount> userGrowth) {}

    /** source: SCHEDULE (estimated from the timetable) or REPORTED (gate reported shut right now). */
    public record RouteImpact(Long crossingId, String name, String code, String status,
                              double offRouteKm, LocalDateTime eta, int waitMins,
                              LocalDateTime nextCloseTime, String source, String confidence) {}

    public record RoutePlan(int leaveInMins, int totalDelayMins, List<RouteImpact> impacts) {}

    public record RouteEstimateResponse(double distanceKm, int travelMins, int crossingCount,
                                        RoutePlan planned, RoutePlan best,
                                        int plannedTotalMins, int bestTotalMins, String advice) {}
}
