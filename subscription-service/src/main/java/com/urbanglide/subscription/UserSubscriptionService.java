
package com.urbanglide.subscription;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserSubscriptionService {

    private final UserSubscriptionRepository subscriptionRepository;
    private final SubscriptionPlanRepository planRepository;
    private final PassRedemptionRepository redemptionRepository;

    public UserSubscriptionService(
            UserSubscriptionRepository subscriptionRepository,
            SubscriptionPlanRepository planRepository,
            PassRedemptionRepository redemptionRepository) {
        this.subscriptionRepository = subscriptionRepository;
        this.planRepository = planRepository;
        this.redemptionRepository = redemptionRepository;
    }

    public List<UserSubscription> getUserSubscriptions(String username) {
        return subscriptionRepository.findByUsername(username);
    }

    @Transactional
    public UserSubscription purchaseSubscription(String username, Long planId) {

        if (username == null || username.isBlank()) {
            throw new IllegalArgumentException("Username is required");
        }

        SubscriptionPlan plan = planRepository.findById(planId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Subscription plan not found"));

        if (!plan.isActive()) {
            throw new IllegalArgumentException("Subscription plan is inactive");
        }

        UserSubscription subscription = new UserSubscription();
        subscription.setUsername(username);
        subscription.setPlan(plan);
        subscription.setPurchaseDate(LocalDate.now());
        subscription.setRemainingRides(plan.getMaxRides());
        subscription.setDiscountPercentage(plan.getDiscountPercentage());
        subscription.setPaymentStatus(
                UserSubscription.PaymentStatus.PENDING);
        subscription.setSubscriptionStatus(
                UserSubscription.SubscriptionStatus.PENDING);

        return subscriptionRepository.save(subscription);
    }

    @Transactional
    public UserSubscription activateAfterVerifiedPayment(Long subscriptionId) {

        UserSubscription subscription = subscriptionRepository.findById(subscriptionId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Subscription not found"));

        if (subscription.getPaymentStatus()
                != UserSubscription.PaymentStatus.SUCCESS) {
            throw new IllegalStateException(
                    "Verified successful payment is required before activation");
        }

        if (subscription.getSubscriptionStatus()
                != UserSubscription.SubscriptionStatus.PENDING) {
            throw new IllegalStateException(
                    "Only pending subscriptions can be activated");
        }

        LocalDate today = LocalDate.now();
        subscription.setActivationDate(today);
        subscription.setExpiryDate(
                today.plusDays(subscription.getPlan().getValidityDays()));
        if (subscription.getPassCode() == null) {
            subscription.setPassCode(generateUniquePassCode());
        }
        subscription.setSubscriptionStatus(
                UserSubscription.SubscriptionStatus.ACTIVE);

        return subscriptionRepository.save(subscription);
    }

    // College demonstration only: simulates successful payment.
    @Transactional
    public UserSubscription simulateSuccessfulPayment(
            Long subscriptionId,
            String paymentMethod) {

        UserSubscription subscription = subscriptionRepository.findById(subscriptionId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Subscription not found"));

        String normalizedMethod = paymentMethod == null
                ? ""
                : paymentMethod.trim().toUpperCase(Locale.ROOT);
        if (!List.of("UPI", "CARD", "WALLET").contains(normalizedMethod)) {
            throw new IllegalArgumentException(
                    "Pass payments support UPI, Card, or Wallet; cash is not accepted");
        }

        if (subscription.getPaymentStatus()
                == UserSubscription.PaymentStatus.SUCCESS
                && subscription.getSubscriptionStatus()
                        == UserSubscription.SubscriptionStatus.ACTIVE) {
            if (subscription.getPassCode() == null) {
                subscription.setPassCode(generateUniquePassCode());
                return subscriptionRepository.save(subscription);
            }
            return subscription;
        }

        if (subscription.getPaymentStatus()
                != UserSubscription.PaymentStatus.PENDING
                || subscription.getSubscriptionStatus()
                != UserSubscription.SubscriptionStatus.PENDING) {
            throw new IllegalStateException(
                    "Only pending subscriptions can be activated");
        }

        subscription.setPaymentMethod(normalizedMethod);
        subscription.setPaymentStatus(
                UserSubscription.PaymentStatus.SUCCESS);
        subscription.setPassCode(generateUniquePassCode());

        LocalDate today = LocalDate.now();
        subscription.setActivationDate(today);
        subscription.setExpiryDate(
                today.plusDays(subscription.getPlan().getValidityDays()));
        subscription.setSubscriptionStatus(
                UserSubscription.SubscriptionStatus.ACTIVE);

        return subscriptionRepository.save(subscription);
    }

    @Transactional(readOnly = true)
    public PassQuote validatePass(PassRequest request) {
        validateRequest(request, false);
        PassRedemption existing = request.rideId() == null
                ? null
                : redemptionRepository.findByRideId(request.rideId()).orElse(null);
        if (existing != null) {
            if (!existing.getSubscription().getPassCode()
                    .equals(normalizePassCode(request.passCode()))
                    || !existing.getSubscription().getUsername()
                            .equals(request.username())) {
                throw new IllegalArgumentException(
                        "This pass cannot be used for this ride");
            }
            return quote(existing.getSubscription(), existing.getOriginalFare(),
                    existing.getDiscountAmount(), existing.getFinalFare());
        }

        UserSubscription subscription = subscriptionRepository
                .findByPassCode(normalizePassCode(request.passCode()))
                .orElseThrow(() -> new IllegalArgumentException("Pass ID not found"));
        validateEligibleSubscription(subscription, request.username());
        return createQuote(subscription, request.fare());
    }

    @Transactional
    public PassQuote redeemPass(PassRequest request) {
        validateRequest(request, true);
        String passCode = normalizePassCode(request.passCode());

        PassRedemption existing = redemptionRepository.findByRideId(request.rideId())
                .orElse(null);
        if (existing != null) {
            if (!existing.getSubscription().getPassCode().equals(passCode)
                    || !existing.getSubscription().getUsername()
                            .equals(request.username())) {
                throw new IllegalArgumentException(
                        "A different pass has already been used for this ride");
            }
            return quote(existing.getSubscription(), existing.getOriginalFare(),
                    existing.getDiscountAmount(), existing.getFinalFare());
        }

        UserSubscription subscription = subscriptionRepository
                .findByPassCodeForUpdate(passCode)
                .orElseThrow(() -> new IllegalArgumentException("Pass ID not found"));
        validateEligibleSubscription(subscription, request.username());

        PassQuote result = createQuote(subscription, request.fare());
        redemptionRepository.save(new PassRedemption(
                subscription,
                request.rideId(),
                result.originalFare(),
                result.discountAmount(),
                result.finalFare()));

        int remainingRides = subscription.getRemainingRides() - 1;
        subscription.setRemainingRides(remainingRides);
        if (remainingRides == 0) {
            subscription.setSubscriptionStatus(
                    UserSubscription.SubscriptionStatus.EXHAUSTED);
        }
        subscriptionRepository.save(subscription);

        return new PassQuote(
                result.subscriptionId(),
                result.passCode(),
                result.planName(),
                result.discountPercentage(),
                remainingRides,
                result.originalFare(),
                result.discountAmount(),
                result.finalFare());
    }

    private void validateRequest(PassRequest request, boolean requireRideId) {
        if (request == null || request.username() == null
                || request.username().isBlank()) {
            throw new IllegalArgumentException("Username is required");
        }
        if (request.passCode() == null || request.passCode().isBlank()) {
            throw new IllegalArgumentException("Pass ID is required");
        }
        if (requireRideId && (request.rideId() == null || request.rideId() <= 0)) {
            throw new IllegalArgumentException("A valid ride ID is required");
        }
        if (!requireRideId && request.rideId() != null && request.rideId() <= 0) {
            throw new IllegalArgumentException("A valid ride ID is required");
        }
        if (!Double.isFinite(request.fare()) || request.fare() < 0) {
            throw new IllegalArgumentException("A valid fare is required");
        }
    }

    private void validateEligibleSubscription(
            UserSubscription subscription,
            String username) {
        if (!subscription.getUsername().equals(username)) {
            throw new IllegalArgumentException("This pass belongs to another user");
        }
        if (subscription.getPaymentStatus()
                != UserSubscription.PaymentStatus.SUCCESS
                || subscription.getSubscriptionStatus()
                        != UserSubscription.SubscriptionStatus.ACTIVE) {
            throw new IllegalArgumentException("This pass is not active");
        }
        if (subscription.getExpiryDate() == null
                || subscription.getExpiryDate().isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("This pass has expired");
        }
        if (subscription.getRemainingRides() <= 0) {
            throw new IllegalArgumentException("This pass has no rides remaining");
        }
    }

    private PassQuote createQuote(UserSubscription subscription, double fare) {
        double discount = Math.round(
                fare * subscription.getDiscountPercentage()) / 100.0;
        return quote(subscription, fare, discount, fare - discount);
    }

    private PassQuote quote(
            UserSubscription subscription,
            double originalFare,
            double discountAmount,
            double finalFare) {
        return new PassQuote(
                subscription.getId(),
                subscription.getPassCode(),
                subscription.getPlan().getPlanName(),
                subscription.getDiscountPercentage(),
                subscription.getRemainingRides(),
                originalFare,
                discountAmount,
                finalFare);
    }

    private String normalizePassCode(String passCode) {
        return passCode.trim().toUpperCase(Locale.ROOT);
    }

    private String generateUniquePassCode() {
        String passCode;
        do {
            passCode = "UG-" + UUID.randomUUID().toString()
                    .replace("-", "").substring(0, 12).toUpperCase(Locale.ROOT);
        } while (subscriptionRepository.existsByPassCode(passCode));
        return passCode;
    }

}
