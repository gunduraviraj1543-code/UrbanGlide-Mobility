package com.urbanglide.subscription;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PassRedemptionRepository extends JpaRepository<PassRedemption, Long> {

    Optional<PassRedemption> findByRideId(Long rideId);
}
