
package com.urbanglide.subscription;

import java.util.List;

import org.springframework.stereotype.Service;

@Service
public class SubscriptionPlanService {

    private final SubscriptionPlanRepository repository;

    public SubscriptionPlanService(SubscriptionPlanRepository repository) {
        this.repository = repository;
    }

    public List<SubscriptionPlan> getAllPlans() {
        return repository.findAll();
    }

    public SubscriptionPlan getPlanById(Long id) {
        return repository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Subscription plan not found"));
    }

    public SubscriptionPlan createPlan(SubscriptionPlan plan) {
        if (plan.getPlanName() == null || plan.getPlanName().isBlank()) {
            throw new IllegalArgumentException("Plan name is required");
        }

        if (plan.getSubscriptionFee() <= 0
                || plan.getDiscountPercentage() < 0
                || plan.getDiscountPercentage() > 100
                || plan.getMaxRides() <= 0
                || plan.getValidityDays() <= 0) {
            throw new IllegalArgumentException("Invalid subscription plan values");
        }

        return repository.save(plan);
    }
}
