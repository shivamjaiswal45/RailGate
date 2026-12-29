package com.railgate.railgate.repository;

import com.railgate.railgate.entity.Train;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TrainRepository extends JpaRepository<Train, Long> {
    List<Train> findByActiveTrueOrderByTrainNumberAsc();
    boolean existsByTrainNumber(String trainNumber);
    long countByActiveTrue();
}
