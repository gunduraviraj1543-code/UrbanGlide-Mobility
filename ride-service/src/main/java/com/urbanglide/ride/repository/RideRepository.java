package com.urbanglide.ride.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.urbanglide.ride.entity.Ride;

public interface RideRepository extends JpaRepository<Ride, Long> {
}