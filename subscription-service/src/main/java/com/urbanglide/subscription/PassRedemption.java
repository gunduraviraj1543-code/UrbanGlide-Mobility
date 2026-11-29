package com.urbanglide.subscription;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "pass_redemptions")
public class PassRedemption {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "subscription_id", nullable = false)
    private UserSubscription subscription;

    @Column(nullable = false, unique = true)
    private Long rideId;

    @Column(nullable = false)
    private double originalFare;

    @Column(nullable = false)
    private double discountAmount;

    @Column(nullable = false)
    private double finalFare;

    @Column(nullable = false)
    private LocalDateTime redeemedAt = LocalDateTime.now();

    protected PassRedemption() {
    }

    public PassRedemption(
            UserSubscription subscription,
            Long rideId,
            double originalFare,
            double discountAmount,
            double finalFare) {
        this.subscription = subscription;
        this.rideId = rideId;
        this.originalFare = originalFare;
        this.discountAmount = discountAmount;
        this.finalFare = finalFare;
    }

    public UserSubscription getSubscription() {
        return subscription;
    }

    public Long getRideId() {
        return rideId;
    }

    public double getOriginalFare() {
        return originalFare;
    }

    public double getDiscountAmount() {
        return discountAmount;
    }

    public double getFinalFare() {
        return finalFare;
    }
}
