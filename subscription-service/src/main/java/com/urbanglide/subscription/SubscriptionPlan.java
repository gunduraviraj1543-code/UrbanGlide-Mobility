
package com.urbanglide.subscription;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "subscription_plans")
public class SubscriptionPlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String planName;
    private double subscriptionFee;
    private int discountPercentage;
    private int maxRides;
    private int validityDays;
    private boolean active = true;

    public SubscriptionPlan() {
    }

    public SubscriptionPlan(String planName, double subscriptionFee,
            int discountPercentage, int maxRides, int validityDays) {
        this.planName = planName;
        this.subscriptionFee = subscriptionFee;
        this.discountPercentage = discountPercentage;
        this.maxRides = maxRides;
        this.validityDays = validityDays;
        this.active = true;
    }

    public Long getId() {
        return id;
    }

    public String getPlanName() {
        return planName;
    }

    public void setPlanName(String planName) {
        this.planName = planName;
    }

    public double getSubscriptionFee() {
        return subscriptionFee;
    }

    public void setSubscriptionFee(double subscriptionFee) {
        this.subscriptionFee = subscriptionFee;
    }

    public int getDiscountPercentage() {
        return discountPercentage;
    }

    public void setDiscountPercentage(int discountPercentage) {
        this.discountPercentage = discountPercentage;
    }

    public int getMaxRides() {
        return maxRides;
    }

    public void setMaxRides(int maxRides) {
        this.maxRides = maxRides;
    }

    public int getValidityDays() {
        return validityDays;
    }

    public void setValidityDays(int validityDays) {
        this.validityDays = validityDays;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }
}
