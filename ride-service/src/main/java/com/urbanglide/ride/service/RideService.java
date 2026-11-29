
package com.urbanglide.ride.service;

import java.util.List;
import java.util.Locale;
import java.util.Random;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.urbanglide.ride.entity.Ride;
import com.urbanglide.ride.repository.RideRepository;

@Service
public class RideService {

    private final RideRepository rideRepository;
    private final RestClient restClient;

    public RideService(
            RideRepository rideRepository,
            @Value("${subscription.service.url:http://localhost:8085}")
            String subscriptionServiceUrl) {

        this.rideRepository = rideRepository;

        SimpleClientHttpRequestFactory factory =
                new SimpleClientHttpRequestFactory();

        factory.setConnectTimeout(3000);
        factory.setReadTimeout(3000);

        this.restClient = RestClient.builder()
                .baseUrl(subscriptionServiceUrl)
                .requestFactory(factory)
                .build();
    }

    public Ride bookRide(Ride ride) {

        if (ride.getUsername() == null
                || ride.getUsername().isBlank()) {
            throw new IllegalArgumentException(
                    "Username is required");
        }

        String vehicleType = ride.getVehicleType() == null
                ? ""
                : ride.getVehicleType().trim().toLowerCase(Locale.ROOT);
        double distanceKm = ride.getDistanceKm() == null ? 0.0 : ride.getDistanceKm();
        double originalFare = FareCalculator.calculate(distanceKm, vehicleType);
        ride.setVehicleType(vehicleType);
        ride.setOriginalFare(originalFare);
        ride.setDiscountAmount(0.0);
        ride.setFinalFare(originalFare);
        ride.setSubscriptionId(null);
        ride.setPassCode(ride.getPassCode() == null
                ? null
                : ride.getPassCode().trim());

        String otp = String.format(
                "%04d", new Random().nextInt(10000));
        ride.setOtp(otp);

        if (ride.getStatus() == null
                || ride.getStatus().isBlank()) {
            ride.setStatus("REQUESTED");
        }

        return rideRepository.save(ride);
    }

    public List<Ride> getAllRides() {
        return rideRepository.findAll();
    }

    public Ride getRideById(Long id) {
        return rideRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Ride not found"));
    }

    public Ride updateRideStatus(Long id, String status) {

        if (status == null || status.isBlank()) {
            throw new IllegalArgumentException(
                    "Ride status is required");
        }

        Ride ride = getRideById(id);
        String newStatus = status.toUpperCase();
        if ("CANCELLED".equals(newStatus)) {
            throw new IllegalArgumentException(
                    "Cancel the ride with a reason using the cancel endpoint");
        }

        ride.setStatus(newStatus);
        return rideRepository.save(ride);
    }

    public Ride cancelRide(Long id, RideCancellationRequest request) {
        if (request == null || request.username() == null
                || request.username().isBlank()) {
            throw new IllegalArgumentException("Username is required");
        }
        if (request.reason() == null || request.reason().isBlank()
                || request.reason().trim().length() < 5
                || request.reason().trim().length() > 500) {
            throw new IllegalArgumentException(
                    "Cancellation reason must be between 5 and 500 characters");
        }

        Ride ride = getRideById(id);
        if (!ride.getUsername().equals(request.username())) {
            throw new IllegalArgumentException(
                    "Ride does not belong to this user");
        }
        if (!"REQUESTED".equalsIgnoreCase(ride.getStatus())
                && !"DRIVER_ASSIGNED".equalsIgnoreCase(ride.getStatus())) {
            throw new IllegalStateException(
                    "Only requested or driver-assigned rides can be cancelled");
        }
        ride.setCancellationReason(request.reason().trim());
        ride.setStatus("CANCELLED");
        return rideRepository.save(ride);
    }

    public Ride applyPass(Long rideId, PassApplicationRequest request) {
        Ride ride = getRideById(rideId);
        if (request == null || request.username() == null
                || !ride.getUsername().equals(request.username())) {
            throw new IllegalArgumentException("Ride does not belong to this user");
        }
        if (!"COMPLETED".equalsIgnoreCase(ride.getStatus())) {
            throw new IllegalStateException(
                    "A pass can only be used on a completed ride");
        }
        if (request.passCode() == null || request.passCode().isBlank()) {
            throw new IllegalArgumentException("Pass ID is required");
        }
        if (ride.getSubscriptionId() != null
                && !request.passCode().equalsIgnoreCase(ride.getPassCode())) {
            throw new IllegalStateException(
                    "A pass has already been used for this ride");
        }

        PassQuote quote = restClient.post()
                .uri("/subscriptions/redeem-pass")
                .body(new PassRequest(
                        request.username(),
                        request.passCode(),
                        rideId,
                        ride.getOriginalFare()))
                .retrieve()
                .body(PassQuote.class);
        if (quote == null) {
            throw new IllegalStateException("Pass redemption returned no result");
        }

        ride.setSubscriptionId(quote.subscriptionId());
        ride.setPassCode(quote.passCode());
        ride.setDiscountAmount(quote.discountAmount());
        ride.setFinalFare(quote.finalFare());
        return rideRepository.save(ride);
    }

    public Ride assignDriver(Long rideId, Long driverId) {

        Ride ride = getRideById(rideId);
        ride.setDriverId(driverId);
        ride.setStatus("DRIVER_ASSIGNED");

        return rideRepository.save(ride);
    }

    private record PassRequest(
            String username,
            String passCode,
            Long rideId,
            double fare) {
    }

    private record PassQuote(
            Long subscriptionId,
            String passCode,
            String planName,
            int discountPercentage,
            int remainingRides,
            double originalFare,
            double discountAmount,
            double finalFare) {
    }
}
