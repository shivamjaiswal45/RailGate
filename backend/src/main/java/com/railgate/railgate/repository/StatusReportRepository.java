package com.railgate.railgate.repository;

import com.railgate.railgate.entity.StatusReport;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface StatusReportRepository extends JpaRepository<StatusReport, Long> {

    /** Live reports across every crossing (used to work out all consensuses in one go). */
    @Query("select r from StatusReport r join fetch r.user join fetch r.crossing " +
           "where r.createdAt >= :since and r.resolved = false")
    List<StatusReport> findActiveSince(@Param("since") LocalDateTime since);

    @Query("select r from StatusReport r join fetch r.user join fetch r.crossing " +
           "where r.crossing.id = :crossingId and r.createdAt >= :since and r.resolved = false " +
           "order by r.createdAt desc")
    List<StatusReport> findActiveByCrossing(@Param("crossingId") Long crossingId,
                                            @Param("since") LocalDateTime since);

    @Query("select r from StatusReport r join fetch r.user join fetch r.crossing where r.id = :id")
    Optional<StatusReport> findByIdFetch(@Param("id") Long id);

    Optional<StatusReport> findFirstByUserIdAndCrossingIdAndResolvedFalseAndCreatedAtAfterOrderByCreatedAtDesc(
            Long userId, Long crossingId, LocalDateTime after);

    long countByResolvedFalseAndCreatedAtAfter(LocalDateTime after);
}
