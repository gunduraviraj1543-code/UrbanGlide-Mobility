package com.urbanglide.subscription;

public record PassRequest(
        String username,
        String passCode,
        Long rideId,
        double fare) {
}
