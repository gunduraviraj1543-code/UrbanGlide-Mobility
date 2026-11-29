package com.urbanglide.subscription;

public record PassQuote(
        Long subscriptionId,
        String passCode,
        String planName,
        int discountPercentage,
        int remainingRides,
        double originalFare,
        double discountAmount,
        double finalFare) {
}
