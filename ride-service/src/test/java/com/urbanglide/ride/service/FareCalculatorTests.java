package com.urbanglide.ride.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class FareCalculatorTests {

    @Test
    void appliesDifferentMinimumFaresForBikeAndAuto() {
        assertEquals(30, FareCalculator.calculate(1, "bike"));
        assertEquals(50, FareCalculator.calculate(1, "auto"));
    }

    @Test
    void fareIncreasesWithRouteDistance() {
        assertEquals(78, FareCalculator.calculate(10, "bike"));
        assertEquals(125, FareCalculator.calculate(10, "auto"));
    }

    @Test
    void rejectsUnsupportedVehiclesAndInvalidDistances() {
        assertThrows(IllegalArgumentException.class,
                () -> FareCalculator.calculate(10, "scooter"));
        assertThrows(IllegalArgumentException.class,
                () -> FareCalculator.calculate(0, "bike"));
    }
}
