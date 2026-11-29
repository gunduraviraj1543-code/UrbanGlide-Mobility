package com.urbanglide.ride.service;

import java.util.Locale;
import java.util.Map;

final class FareCalculator {

    private static final Map<String, Rate> RATES = Map.of(
            "bike", new Rate(18, 6, 30),
            "auto", new Rate(25, 10, 50),
            "mini", new Rate(45, 14, 80),
            "sedan", new Rate(60, 17, 100));

    private FareCalculator() {
    }

    static double calculate(double distanceKm, String vehicleType) {
        if (!Double.isFinite(distanceKm) || distanceKm <= 0 || distanceKm > 500) {
            throw new IllegalArgumentException(
                    "A valid route distance between 0 and 500 km is required");
        }

        Rate rate = RATES.get(vehicleType == null
                ? ""
                : vehicleType.trim().toLowerCase(Locale.ROOT));
        if (rate == null) {
            throw new IllegalArgumentException(
                    "Vehicle type must be bike, auto, mini, or sedan");
        }

        return Math.max(rate.minimumFare,
                Math.round(rate.baseFare + distanceKm * rate.perKm));
    }

    private record Rate(double baseFare, double perKm, double minimumFare) {
    }
}
