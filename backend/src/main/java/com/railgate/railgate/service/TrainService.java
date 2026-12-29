package com.railgate.railgate.service;

import com.railgate.railgate.dto.Dtos.TrainRequest;
import com.railgate.railgate.dto.Dtos.TrainResponse;
import com.railgate.railgate.entity.Train;
import com.railgate.railgate.exception.ApiException;
import com.railgate.railgate.repository.TrainRepository;
import com.railgate.railgate.util.Mappers;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TrainService {

    private final TrainRepository trainRepo;

    public List<TrainResponse> list() {
        return trainRepo.findByActiveTrueOrderByTrainNumberAsc().stream().map(Mappers::train).toList();
    }

    public TrainResponse get(Long id) {
        return Mappers.train(find(id));
    }

    @Transactional
    public TrainResponse create(TrainRequest r) {
        if (trainRepo.existsByTrainNumber(r.trainNumber().trim())) {
            throw ApiException.conflict("Train " + r.trainNumber() + " already exists");
        }
        return Mappers.train(trainRepo.save(Train.builder()
                .trainNumber(r.trainNumber().trim()).trainName(r.trainName().trim())
                .fromStation(r.fromStation().trim()).toStation(r.toStation().trim()).build()));
    }

    @Transactional
    public TrainResponse update(Long id, TrainRequest r) {
        Train t = find(id);
        t.setTrainName(r.trainName().trim());
        t.setFromStation(r.fromStation().trim());
        t.setToStation(r.toStation().trim());
        return Mappers.train(t);
    }

    @Transactional
    public void deactivate(Long id) {
        find(id).setActive(false);
    }

    private Train find(Long id) {
        return trainRepo.findById(id).orElseThrow(() -> ApiException.notFound("Train not found"));
    }
}
