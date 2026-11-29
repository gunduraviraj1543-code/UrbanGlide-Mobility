package com.urbanglide.ride.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.urbanglide.ride.entity.Ride;
import com.urbanglide.ride.service.PassApplicationRequest;
import com.urbanglide.ride.service.RideCancellationRequest;
import com.urbanglide.ride.service.RideService;

@RestController
@RequestMapping("/rides")
public class RideController {

    private final RideService rideService;

    public RideController(RideService rideService) {
        this.rideService = rideService;
    }

    @PostMapping("/book")
    public ResponseEntity<Ride> bookRide(@RequestBody Ride ride) {
        return ResponseEntity.ok(rideService.bookRide(ride));
    }

    @GetMapping
    public ResponseEntity<List<Ride>> getAllRides() {
        return ResponseEntity.ok(rideService.getAllRides());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Ride> getRideById(@PathVariable Long id) {
        return ResponseEntity.ok(rideService.getRideById(id));
    }

    @PostMapping("/{id}/apply-pass")
    public ResponseEntity<Ride> applyPass(
            @PathVariable Long id,
            @RequestBody PassApplicationRequest request) {
        return ResponseEntity.ok(rideService.applyPass(id, request));
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<Ride> updateRideStatus(
            @PathVariable Long id,
            @RequestParam String status) {

        return ResponseEntity.ok(
                rideService.updateRideStatus(id, status)
        );
    }

    @PutMapping("/{id}/cancel")
    public ResponseEntity<Ride> cancelRide(
            @PathVariable Long id,
            @RequestBody RideCancellationRequest request) {
        return ResponseEntity.ok(rideService.cancelRide(id, request));
    }

    @PostMapping("/{id}/verify-otp")
    public ResponseEntity<String> verifyOtp(
            @PathVariable Long id,
            @RequestParam String otp) {

        Ride ride = rideService.getRideById(id);

        if (ride.getOtp().equals(otp)) {
            return ResponseEntity.ok("OTP verified successfully");
        }

        return ResponseEntity.badRequest().body("Invalid OTP");
    }

    @PutMapping("/{id}/assign-driver")
    public ResponseEntity<Ride> assignDriver(
            @PathVariable Long id,
            @RequestParam Long driverId) {

        return ResponseEntity.ok(
                rideService.assignDriver(id, driverId)
        );
    }
}