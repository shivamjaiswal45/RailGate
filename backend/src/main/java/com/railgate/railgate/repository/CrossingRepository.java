package com.railgate.railgate.repository;

import com.railgate.railgate.entity.Crossing;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CrossingRepository extends JpaRepository<Crossing, Long> {

    @EntityGraph(attributePaths = "operator")
    List<Crossing> findByActiveTrueOrderByNameAsc();

    @EntityGraph(attributePaths = "operator")
    List<Crossing> findByActiveTrueAndOperatorIdOrderByNameAsc(Long operatorId);

    @EntityGraph(attributePaths = "operator")
    List<Crossing> findByActiveTrueAndOperatorIsNullOrderByNameAsc();

    @Override
    @EntityGraph(attributePaths = "operator")
    Optional<Crossing> findById(Long id);

    boolean existsByCode(String code);

    long countByActiveTrue();

    long countByActiveTrueAndStatus(Crossing.Status status);
}
