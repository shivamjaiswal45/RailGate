package com.railgate.railgate.repository;

import com.railgate.railgate.entity.ReportVote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ReportVoteRepository extends JpaRepository<ReportVote, Long> {

    @Query("select v from ReportVote v join fetch v.user where v.report.id in :ids")
    List<ReportVote> findByReportIds(@Param("ids") Collection<Long> ids);

    Optional<ReportVote> findByReportIdAndUserId(Long reportId, Long userId);

    void deleteByReportId(Long reportId);
}
