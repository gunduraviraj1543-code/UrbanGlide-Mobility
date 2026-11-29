package com.urbanglide.subscription;

import java.util.Locale;
import java.util.UUID;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class PassCodeInitializer {

    @Bean
    CommandLineRunner assignPassCodesToExistingSubscriptions(
            UserSubscriptionRepository repository) {
        return args -> repository
                .findByPassCodeIsNullAndPaymentStatusAndSubscriptionStatus(
                        UserSubscription.PaymentStatus.SUCCESS,
                        UserSubscription.SubscriptionStatus.ACTIVE)
                .forEach(subscription -> {
                    String passCode;
                    do {
                        passCode = "UG-" + UUID.randomUUID().toString()
                                .replace("-", "").substring(0, 12)
                                .toUpperCase(Locale.ROOT);
                    } while (repository.existsByPassCode(passCode));
                    subscription.setPassCode(passCode);
                    repository.save(subscription);
                });
    }
}
