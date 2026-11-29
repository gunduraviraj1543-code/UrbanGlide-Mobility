package com.urbanglide.ride.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.urbanglide.ride.entity.Ride;
import com.urbanglide.ride.repository.RideRepository;

@ExtendWith(MockitoExtension.class)
class RideServiceCancellationTest {

    @Mock
    private RideRepository rideRepository;

    private RideService rideService;
    private Ride ride;

    @BeforeEach
    void setUp() {
        rideService = new RideService(rideRepository, "http://localhost:8085");
        ride = new Ride();
        ride.setId(42L);
        ride.setUsername("rider");
        ride.setStatus("DRIVER_ASSIGNED");
    }

    @Test
    void cancelRideStoresReasonAndChangesStatus() {
        when(rideRepository.findById(42L)).thenReturn(Optional.of(ride));
        when(rideRepository.save(any(Ride.class))).thenAnswer(invocation -> invocation.getArgument(0));
        Ride cancelled = rideService.cancelRide(
                42L, new RideCancellationRequest("rider", " Plans changed "));

        assertEquals("CANCELLED", cancelled.getStatus());
        assertEquals("Plans changed", cancelled.getCancellationReason());
        verify(rideRepository).save(ride);
    }

    @Test
    void cancelRideRequiresReason() {
        assertThrows(IllegalArgumentException.class, () ->
                rideService.cancelRide(42L, new RideCancellationRequest("rider", "  ")));
    }

    @Test
    void cancelRideRequiresRideOwner() {
        when(rideRepository.findById(42L)).thenReturn(Optional.of(ride));
        assertThrows(IllegalArgumentException.class, () ->
                rideService.cancelRide(42L, new RideCancellationRequest("someone-else", "Plans changed")));
    }

    @Test
    void completedRideCannotBeCancelled() {
        ride.setStatus("COMPLETED");
        when(rideRepository.findById(42L)).thenReturn(Optional.of(ride));
        assertThrows(IllegalStateException.class, () ->
                rideService.cancelRide(42L, new RideCancellationRequest("rider", "Plans changed")));
    }
}
