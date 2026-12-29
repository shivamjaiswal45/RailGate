package com.railgate.railgate.service;

import com.railgate.railgate.dto.Dtos.ReportRequest;
import com.railgate.railgate.dto.Dtos.ReportResponse;
import com.railgate.railgate.entity.ClosureLog;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.entity.ReportVote;
import com.railgate.railgate.entity.StatusReport;
import com.railgate.railgate.entity.User;
import com.railgate.railgate.exception.ApiException;
import com.railgate.railgate.repository.ClosureLogRepository;
import com.railgate.railgate.repository.CrossingRepository;
import com.railgate.railgate.repository.ReportVoteRepository;
import com.railgate.railgate.repository.StatusReportRepository;
import com.railgate.railgate.util.TimeUtil;
import com.railgate.railgate.websocket.BroadcastService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * Crowdsourced verification.
 *
 * 1. A commuter reports what the gate is really doing (a different status from the one shown = a correction).
 * 2. Other users verify or dispute that report.
 * 3. Each live report is worth 1 + (verifications - disputes), staff counting extra. The weights are summed
 *    per claimed status. If a status that differs from the official one has enough support, and beats the
 *    support for the official one by a margin, commuters' status overrides the official one on screen.
 *
 * Only reports newer than the last official status change, and younger than the TTL, count.
 * A real operator action or a schedule change therefore always wipes out stale opinions.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CrowdService {

    private final StatusReportRepository reportRepo;
    private final ReportVoteRepository voteRepo;
    private final ClosureLogRepository logRepo;
    private final CrossingRepository crossingRepo;
    private final AccessService access;
    private final NotificationService notifications;
    private final BroadcastService broadcast;

    @Value("${railgate.crowd.report-ttl-mins:15}")
    private int ttlMins;

    @Value("${railgate.crowd.min-support:3}")
    private int minSupport;

    @Value("${railgate.crowd.margin:2}")
    private int margin;

    @Value("${railgate.crowd.staff-weight:3}")
    private int staffWeight;

    /** Last effective status we broadcast per crossing, so expiry of a consensus is noticed and pushed. */
    private final Map<Long, String> lastSeen = new ConcurrentHashMap<>();

    // ------------------------------------------------------------------ consensus

    public Map<Long, Consensus> consensusFor(Collection<Crossing> crossings) {
        LocalDateTime since = TimeUtil.now().minusMinutes(ttlMins);
        List<StatusReport> reports = reportRepo.findActiveSince(since);
        Map<Long, List<StatusReport>> byCrossing = reports.stream()
                .collect(Collectors.groupingBy(r -> r.getCrossing().getId()));
        Map<Long, List<ReportVote>> votes = votesFor(reports);

        Map<Long, Consensus> out = new HashMap<>();
        for (Crossing c : crossings) {
            out.put(c.getId(), compute(c, byCrossing.getOrDefault(c.getId(), List.of()), votes));
        }
        return out;
    }

    public Consensus consensusFor(Crossing c) {
        return consensusFor(List.of(c)).get(c.getId());
    }

    private Consensus compute(Crossing c, List<StatusReport> reports, Map<Long, List<ReportVote>> votes) {
        LocalDateTime lastChange = c.getLastStatusChange();
        Map<Crossing.Status, Integer> support = new EnumMap<>(Crossing.Status.class);
        Map<Crossing.Status, LocalDateTime> earliest = new EnumMap<>(Crossing.Status.class);

        for (StatusReport r : reports) {
            if (lastChange != null && r.getCreatedAt().isBefore(lastChange)) continue; // about an older state
            int weight = weightOf(r.getUser());
            for (ReportVote v : votes.getOrDefault(r.getId(), List.of())) {
                weight += (v.isAgree() ? 1 : -1) * weightOf(v.getUser());
            }
            if (weight <= 0) continue;
            support.merge(r.getReportedStatus(), weight, Integer::sum);
            earliest.merge(r.getReportedStatus(), r.getCreatedAt(), (a, b) -> a.isBefore(b) ? a : b);
        }

        Crossing.Status best = null;
        int bestSupport = 0;
        for (Map.Entry<Crossing.Status, Integer> e : support.entrySet()) {
            if (e.getKey() != c.getStatus() && e.getValue() > bestSupport) {
                best = e.getKey();
                bestSupport = e.getValue();
            }
        }
        int officialSupport = support.getOrDefault(c.getStatus(), 0);

        if (best != null && bestSupport >= minSupport && bestSupport >= officialSupport + margin) {
            String confidence = bestSupport >= 6 ? "HIGH" : bestSupport >= 4 ? "MEDIUM" : "LOW";
            return new Consensus(best, "COMMUNITY", bestSupport, confidence, earliest.get(best));
        }
        Consensus official = Consensus.official(c);
        return new Consensus(official.effective(), official.source(), officialSupport, null, null);
    }

    private int weightOf(User u) {
        return u.getRole() == User.Role.USER ? 1 : staffWeight;
    }

    // ------------------------------------------------------------------ reports and votes

    @Transactional
    public ReportResponse submit(String email, ReportRequest req) {
        User user = access.currentUser(email);
        Crossing c = crossingRepo.findById(req.crossingId())
                .orElseThrow(() -> ApiException.notFound("Crossing not found"));
        if (!c.isActive()) throw ApiException.badRequest("This crossing is no longer active");

        String reason = req.reason() == null || req.reason().isBlank() ? null : req.reason().trim();
        LocalDateTime now = TimeUtil.now();

        // one live report per person per crossing: a new one replaces the old
        StatusReport report = reportRepo
                .findFirstByUserIdAndCrossingIdAndResolvedFalseAndCreatedAtAfterOrderByCreatedAtDesc(
                        user.getId(), c.getId(), freshSince(c).minusSeconds(1))
                .orElse(null);

        if (report == null) {
            report = reportRepo.save(StatusReport.builder()
                    .user(user).crossing(c)
                    .reportedStatus(req.reportedStatus()).displayedStatus(c.getStatus())
                    .reason(reason).build());
        } else {
            if (report.getReportedStatus() != req.reportedStatus()) {
                voteRepo.deleteByReportId(report.getId()); // votes were about the old claim
            }
            report.setReportedStatus(req.reportedStatus());
            report.setDisplayedStatus(c.getStatus());
            report.setReason(reason);
            report.setCreatedAt(now);
        }

        afterChange(c);
        return toResponse(report, votesFor(List.of(report)).getOrDefault(report.getId(), List.of()), user.getId());
    }

    @Transactional
    public ReportResponse vote(String email, Long reportId, boolean agree) {
        User user = access.currentUser(email);
        StatusReport r = reportRepo.findByIdFetch(reportId)
                .orElseThrow(() -> ApiException.notFound("Report not found"));
        Crossing c = r.getCrossing();

        if (r.getUser().getId().equals(user.getId())) {
            throw ApiException.badRequest("You cannot vote on your own report");
        }
        if (r.isResolved() || r.getCreatedAt().isBefore(freshSince(c))) {
            throw ApiException.badRequest("This report has expired");
        }

        ReportVote existing = voteRepo.findByReportIdAndUserId(reportId, user.getId()).orElse(null);
        if (existing == null) {
            voteRepo.save(ReportVote.builder().report(r).user(user).agree(agree).build());
        } else {
            existing.setAgree(agree);
        }

        afterChange(c);
        return toResponse(r, votesFor(List.of(r)).getOrDefault(r.getId(), List.of()), user.getId());
    }

    /** Live reports for one crossing, with vote counts. email may be null for anonymous visitors. */
    public List<ReportResponse> activeReports(Long crossingId, String email) {
        Crossing c = crossingRepo.findById(crossingId)
                .orElseThrow(() -> ApiException.notFound("Crossing not found"));
        Long myId = email == null ? null : access.currentUser(email).getId();
        List<StatusReport> list = reportRepo.findActiveByCrossing(crossingId, freshSince(c));
        Map<Long, List<ReportVote>> votes = votesFor(list);
        return list.stream()
                .map(r -> toResponse(r, votes.getOrDefault(r.getId(), List.of()), myId))
                .toList();
    }

    /** An operator or admin dismisses a report as wrong or abusive. */
    @Transactional
    public void dismiss(Long reportId, String email) {
        StatusReport r = reportRepo.findByIdFetch(reportId)
                .orElseThrow(() -> ApiException.notFound("Report not found"));
        access.assertCanManage(email, r.getCrossing());
        r.setResolved(true);
        afterChange(r.getCrossing());
    }

    // ------------------------------------------------------------------ keeping everything in sync

    /**
     * Recompute the consensus after something changed, record a commuter-reported closure if there is one,
     * alert staff and watchers when commuters override the official status, and push the update live.
     */
    private void afterChange(Crossing c) {
        Consensus k = consensusFor(c);
        reconcileLog(c, k);

        if (k.community()) {
            String msg = "Commuters report that " + c.getName() + " is " + pretty(k.effective())
                    + " (official status: " + pretty(c.getStatus()) + ").";
            String key = "CROWD:" + c.getId() + ":" + k.effective() + ":" + TimeUtil.now().truncatedTo(ChronoUnit.HOURS);
            notifications.notifyStaff(c, msg, key);
            notifications.notifySubscribers(c, msg, key);
        }
        lastSeen.put(c.getId(), keyOf(k));
        broadcast.gate(c, k);
    }

    /** Called when the official status changes: refresh logs and the remembered state, return the new consensus. */
    @Transactional
    public Consensus refresh(Crossing c) {
        Consensus k = consensusFor(c);
        reconcileLog(c, k);
        lastSeen.put(c.getId(), keyOf(k));
        return k;
    }

    /** Called by the gate engine every tick: catches consensuses that expired on their own. */
    @Transactional
    public void syncAll(List<Crossing> crossings) {
        Map<Long, Consensus> all = consensusFor(crossings);
        for (Crossing c : crossings) {
            Consensus k = all.get(c.getId());
            reconcileLog(c, k);
            String prev = lastSeen.put(c.getId(), keyOf(k));
            if (prev != null && !prev.equals(keyOf(k))) broadcast.gate(c, k);
        }
    }

    /** A closure only commuters noticed still goes into the history that feeds the prediction engine. */
    private void reconcileLog(Crossing c, Consensus k) {
        Optional<ClosureLog> open = logRepo
                .findFirstByCrossingIdAndSourceAndOpenedAtIsNullOrderByClosedAtDesc(c.getId(), ClosureLog.Source.CROWD);
        boolean crowdSaysClosed = k.community() && k.effective() == Crossing.Status.CLOSED;
        LocalDateTime now = TimeUtil.now();

        if (crowdSaysClosed && open.isEmpty()) {
            logRepo.save(ClosureLog.builder().crossing(c)
                    .closedAt(k.since() == null ? now : k.since()).source(ClosureLog.Source.CROWD).build());
        } else if (!crowdSaysClosed && open.isPresent()) {
            ClosureLog log = open.get();
            log.setOpenedAt(now);
            long secs = Duration.between(log.getClosedAt(), now).toSeconds();
            log.setDurationMins((int) Math.max(1, Math.ceil(secs / 60.0)));
        }
    }

    // ------------------------------------------------------------------ helpers

    /** Reports older than this no longer count: the TTL, or the last official status change, whichever is later. */
    private LocalDateTime freshSince(Crossing c) {
        LocalDateTime ttlStart = TimeUtil.now().minusMinutes(ttlMins);
        LocalDateTime changed = c.getLastStatusChange();
        return changed != null && changed.isAfter(ttlStart) ? changed : ttlStart;
    }

    private Map<Long, List<ReportVote>> votesFor(List<StatusReport> reports) {
        if (reports.isEmpty()) return Map.of();
        List<Long> ids = reports.stream().map(StatusReport::getId).toList();
        return voteRepo.findByReportIds(ids).stream()
                .collect(Collectors.groupingBy(v -> v.getReport().getId()));
    }

    private ReportResponse toResponse(StatusReport r, List<ReportVote> votes, Long myId) {
        int agree = 0;
        int disagree = 0;
        String myVote = null;
        for (ReportVote v : votes) {
            if (v.isAgree()) agree++; else disagree++;
            if (myId != null && v.getUser().getId().equals(myId)) myVote = v.isAgree() ? "AGREE" : "DISAGREE";
        }
        String firstName = r.getUser().getName().trim().split("\\s+")[0];
        boolean mine = myId != null && r.getUser().getId().equals(myId);
        return new ReportResponse(r.getId(), r.getCrossing().getId(), r.getReportedStatus().name(),
                r.getDisplayedStatus().name(), r.getReason(), firstName, mine,
                agree, disagree, myVote, r.getCreatedAt());
    }

    private static String keyOf(Consensus k) {
        return k.effective() + "/" + k.source();
    }

    private static String pretty(Crossing.Status s) {
        return switch (s) {
            case OPEN -> "open";
            case CLOSING_SOON -> "closing soon";
            case CLOSED -> "closed";
            case MAINTENANCE -> "under maintenance";
        };
    }
}
