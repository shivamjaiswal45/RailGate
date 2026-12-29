package com.railgate.railgate.repository;

import com.railgate.railgate.entity.Subscription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SubscriptionRepository extends JpaRepository<Subscription, Long> {

    @Query("select s from Subscription s join fetch s.crossing c left join fetch c.operator " +
           "where s.user.id = :userId order by c.name")
    List<Subscription> findByUserIdFetch(@Param("userId") Long userId);

    @Query("select s from Subscription s join fetch s.user where s.crossing.id = :crossingId")
    List<Subscription> findByCrossingIdFetch(@Param("crossingId") Long crossingId);

    Optional<Subscription> findByUserIdAndCrossingId(Long userId, Long crossingId);

    long countByCrossingId(Long crossingId);
}
