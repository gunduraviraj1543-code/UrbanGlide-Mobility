
package com.urbanglide.subscription;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class SubscriptionPlanInitializer {

    @Bean
    CommandLineRunner initializeSubscriptionPlans(
            SubscriptionPlanRepository repository) {

        return args -> {
            if (repository.findByPlanName("Basic").isEmpty()) {
                repository.save(new SubscriptionPlan(
                        "Basic", 199.00, 20, 10, 30));
            }

            if (repository.findByPlanName("Plus").isEmpty()) {
                repository.save(new SubscriptionPlan(
                        "Plus", 399.00, 30, 20, 60));
            }

            if (repository.findByPlanName("Premium").isEmpty()) {
                repository.save(new SubscriptionPlan(
                        "Premium", 599.00, 40, 30, 90));
            }
        };
    }
}
