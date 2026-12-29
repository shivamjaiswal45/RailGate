package com.railgate.railgate.repository;

import com.railgate.railgate.entity.ClosureLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface ClosureLogRepository extends JpaRepository<ClosureLog, Long> {

    /** The still-open closure that the schedule or an operator started (never a commuter-reported one). */
    Optional<ClosureLog> findFirstByCrossingIdAndOpenedAtIsNullAndSourceNotOrderByClosedAtDesc(
            Long crossingId, ClosureLog.Source source);

    /** The still-open closure that commuters reported. */
    Optional<ClosureLog> findFirstByCrossingIdAndSourceAndOpenedAtIsNullOrderByClosedAtDesc(
            Long crossingId, ClosureLog.Source source);

    List<ClosureLog> findByCrossingIdAndClosedAtAfterOrderByClosedAtDesc(Long crossingId, LocalDateTime since);

    List<ClosureLog> findTop20ByCrossingIdOrderByClosedAtDesc(Long crossingId);

    long countByCrossingIdAndClosedAtAfter(Long crossingId, LocalDateTime since);

    @Query("select l from ClosureLog l join fetch l.crossing where l.closedAt >= :since order by l.closedAt desc")
    List<ClosureLog> findSinceFetch(@Param("since") LocalDateTime since);
}
