package com.urbanglide.subscription;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class UserSubscriptionServiceTests {

    @Mock
    private UserSubscriptionRepository subscriptionRepository;

    @Mock
    private SubscriptionPlanRepository planRepository;

    @Mock
    private PassRedemptionRepository redemptionRepository;

    private UserSubscriptionService service;

    @BeforeEach
    void setUp() {
        service = new UserSubscriptionService(
                subscriptionRepository,
                planRepository,
                redemptionRepository);
    }

    @Test
    void successfulPaymentIssuesUniquePassCode() {
        SubscriptionPlan plan = plan();
        UserSubscription first = pendingSubscription(plan);
        UserSubscription second = pendingSubscription(plan);
        when(subscriptionRepository.findById(1L))
                .thenReturn(Optional.of(first), Optional.of(second));
        when(subscriptionRepository.existsByPassCode(anyString()))
                .thenReturn(false);
        when(subscriptionRepository.save(any(UserSubscription.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        UserSubscription activatedFirst = service.simulateSuccessfulPayment(1L, "UPI");
        UserSubscription activatedSecond = service.simulateSuccessfulPayment(1L, "CARD");

        assertNotNull(activatedFirst.getPassCode());
        assertTrue(activatedFirst.getPassCode().matches("UG-[A-F0-9]{12}"));
        assertNotEquals(activatedFirst.getPassCode(), activatedSecond.getPassCode());
    }

    @Test
    void retryingSuccessfulPaymentReturnsExistingPassCode() {
        UserSubscription subscription = activeSubscription(plan(), 10);
        when(subscriptionRepository.findById(1L)).thenReturn(Optional.of(subscription));

        UserSubscription retry = service.simulateSuccessfulPayment(1L, "UPI");

        assertEquals(subscription.getPassCode(), retry.getPassCode());
        verify(subscriptionRepository, never()).save(any(UserSubscription.class));
    }

    @Test
    void retryingPaymentRepairsActiveSubscriptionWithoutPassCode() {
        UserSubscription subscription = activeSubscription(plan(), 10);
        subscription.setPassCode(null);
        when(subscriptionRepository.findById(1L)).thenReturn(Optional.of(subscription));
        when(subscriptionRepository.existsByPassCode(anyString())).thenReturn(false);
        when(subscriptionRepository.save(any(UserSubscription.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        UserSubscription recovered = service.simulateSuccessfulPayment(1L, "UPI");

        assertNotNull(recovered.getPassCode());
        assertTrue(recovered.getPassCode().matches("UG-[A-F0-9]{12}"));
        verify(subscriptionRepository).save(subscription);
    }

    @Test
    void redeemingPassAppliesDiscountAndConsumesOneRide() {
        UserSubscription subscription = activeSubscription(plan(), 2);
        when(redemptionRepository.findByRideId(42L)).thenReturn(Optional.empty());
        when(subscriptionRepository.findByPassCodeForUpdate("UG-ABCDEF123456"))
                .thenReturn(Optional.of(subscription));
        when(subscriptionRepository.save(any(UserSubscription.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        PassQuote result = service.redeemPass(
                new PassRequest("rider", "ug-abcdef123456", 42L, 100.0));

        assertEquals(20.0, result.discountAmount());
        assertEquals(80.0, result.finalFare());
        assertEquals(1, result.remainingRides());
        assertEquals(1, subscription.getRemainingRides());
        verify(redemptionRepository).save(any(PassRedemption.class));
    }

    @Test
    void validatingPassPreviewsDiscountWithoutConsumingRide() {
        UserSubscription subscription = activeSubscription(plan(), 2);
        when(redemptionRepository.findByRideId(42L)).thenReturn(Optional.empty());
        when(subscriptionRepository.findByPassCode("UG-ABCDEF123456"))
                .thenReturn(Optional.of(subscription));

        PassQuote result = service.validatePass(
                new PassRequest("rider", "UG-ABCDEF123456", 42L, 100.0));

        assertEquals(20.0, result.discountAmount());
        assertEquals(80.0, result.finalFare());
        assertEquals(2, subscription.getRemainingRides());
        verify(subscriptionRepository, never()).save(any(UserSubscription.class));
    }

    @Test
    void validatingPassWithoutRideIdPreviewsBookingDiscountWithoutConsumingRide() {
        UserSubscription subscription = activeSubscription(plan(), 2);
        when(subscriptionRepository.findByPassCode("UG-ABCDEF123456"))
                .thenReturn(Optional.of(subscription));

        PassQuote result = service.validatePass(
                new PassRequest("rider", "UG-ABCDEF123456", null, 100.0));

        assertEquals(20.0, result.discountAmount());
        assertEquals(80.0, result.finalFare());
        assertEquals(2, subscription.getRemainingRides());
        verify(redemptionRepository, never()).findByRideId(any());
        verify(subscriptionRepository, never()).save(any(UserSubscription.class));
    }

    @Test
    void retryingSameRideRedemptionDoesNotConsumeAnotherRide() {
        UserSubscription subscription = activeSubscription(plan(), 1);
        PassRedemption redemption = new PassRedemption(
                subscription, 42L, 100.0, 20.0, 80.0);
        when(redemptionRepository.findByRideId(42L))
                .thenReturn(Optional.empty(), Optional.of(redemption));
        when(subscriptionRepository.findByPassCodeForUpdate("UG-ABCDEF123456"))
                .thenReturn(Optional.of(subscription));
        when(subscriptionRepository.save(any(UserSubscription.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        PassRequest request =
                new PassRequest("rider", "UG-ABCDEF123456", 42L, 100.0);
        service.redeemPass(request);
        PassQuote retry = service.redeemPass(request);

        assertEquals(80.0, retry.finalFare());
        assertEquals(0, subscription.getRemainingRides());
        verify(subscriptionRepository).save(subscription);
        verify(redemptionRepository).save(any(PassRedemption.class));
    }

    @Test
    void passCannotBeRedeemedByAnotherUser() {
        UserSubscription subscription = activeSubscription(plan(), 2);
        when(redemptionRepository.findByRideId(42L)).thenReturn(Optional.empty());
        when(subscriptionRepository.findByPassCodeForUpdate("UG-ABCDEF123456"))
                .thenReturn(Optional.of(subscription));

        assertThrows(IllegalArgumentException.class, () -> service.redeemPass(
                new PassRequest("someone-else", "UG-ABCDEF123456", 42L, 100.0)));

        assertEquals(2, subscription.getRemainingRides());
        verify(redemptionRepository, never()).save(any(PassRedemption.class));
    }

    @Test
    void expiredPassCannotBeRedeemed() {
        UserSubscription subscription = activeSubscription(plan(), 2);
        subscription.setExpiryDate(LocalDate.now().minusDays(1));
        when(redemptionRepository.findByRideId(42L)).thenReturn(Optional.empty());
        when(subscriptionRepository.findByPassCodeForUpdate("UG-ABCDEF123456"))
                .thenReturn(Optional.of(subscription));

        assertThrows(IllegalArgumentException.class, () -> service.redeemPass(
                new PassRequest("rider", "UG-ABCDEF123456", 42L, 100.0)));

        assertEquals(2, subscription.getRemainingRides());
        verify(redemptionRepository, never()).save(any(PassRedemption.class));
    }

    @Test
    void exhaustedPassCannotBeRedeemed() {
        UserSubscription subscription = activeSubscription(plan(), 0);
        subscription.setSubscriptionStatus(UserSubscription.SubscriptionStatus.EXHAUSTED);
        when(redemptionRepository.findByRideId(42L)).thenReturn(Optional.empty());
        when(subscriptionRepository.findByPassCodeForUpdate("UG-ABCDEF123456"))
                .thenReturn(Optional.of(subscription));

        assertThrows(IllegalArgumentException.class, () -> service.redeemPass(
                new PassRequest("rider", "UG-ABCDEF123456", 42L, 100.0)));

        verify(redemptionRepository, never()).save(any(PassRedemption.class));
    }

    private SubscriptionPlan plan() {
        return new SubscriptionPlan("Basic", 199.0, 20, 10, 30);
    }

    private UserSubscription pendingSubscription(SubscriptionPlan plan) {
        UserSubscription subscription = new UserSubscription();
        subscription.setUsername("rider");
        subscription.setPlan(plan);
        subscription.setPaymentStatus(UserSubscription.PaymentStatus.PENDING);
        subscription.setSubscriptionStatus(UserSubscription.SubscriptionStatus.PENDING);
        subscription.setRemainingRides(plan.getMaxRides());
        subscription.setDiscountPercentage(plan.getDiscountPercentage());
        return subscription;
    }

    private UserSubscription activeSubscription(SubscriptionPlan plan, int remainingRides) {
        UserSubscription subscription = new UserSubscription();
        subscription.setUsername("rider");
        subscription.setPlan(plan);
        subscription.setPassCode("UG-ABCDEF123456");
        subscription.setPaymentStatus(UserSubscription.PaymentStatus.SUCCESS);
        subscription.setSubscriptionStatus(UserSubscription.SubscriptionStatus.ACTIVE);
        subscription.setExpiryDate(LocalDate.now().plusDays(10));
        subscription.setRemainingRides(remainingRides);
        subscription.setDiscountPercentage(plan.getDiscountPercentage());
        return subscription;
    }
}
