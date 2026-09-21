package com.urbanglide.ride.service;

import java.util.List;
import java.util.Random;

import org.springframework.stereotype.Service;

import com.urbanglide.ride.entity.Ride;
import com.urbanglide.ride.repository.RideRepository;

@Service
public class RideService {

    private final RideRepository rideRepository;

    public RideService(RideRepository rideRepository) {
        this.rideRepository = rideRepository;
    }

    public Ride bookRide(Ride ride) {

        // Generate a random 4-digit OTP
        String otp = String.format("%04d", new Random().nextInt(10000));

        // Set generated OTP to the ride
        ride.setOtp(otp);

        // Set default ride status
        if (ride.getStatus() == null || ride.getStatus().isBlank()) {
            ride.setStatus("REQUESTED");
        }

        return rideRepository.save(ride);
    }

    public List<Ride> getAllRides() {
        return rideRepository.findAll();
    }

    public Ride getRideById(Long id) {
        return rideRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Ride not found"));
    }

    public Ride updateRideStatus(Long id, String status) {
        Ride ride = getRideById(id);
        ride.setStatus(status);
        return rideRepository.save(ride);
    }

    public Ride assignDriver(Long rideId, Long driverId) {

        Ride ride = getRideById(rideId);

        ride.setDriverId(driverId);

        ride.setStatus("DRIVER_ASSIGNED");

        return rideRepository.save(ride);
    }
}