
package com.urbanglide.subscription;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserSubscriptionRepository
        extends JpaRepository<UserSubscription, Long> {

    List<UserSubscription> findByUsername(String username);

    List<UserSubscription> findByUsernameAndSubscriptionStatus(
            String username,
            UserSubscription.SubscriptionStatus subscriptionStatus);

    Optional<UserSubscription> findByPassCode(String passCode);

    boolean existsByPassCode(String passCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select subscription from UserSubscription subscription where subscription.passCode = :passCode")
    Optional<UserSubscription> findByPassCodeForUpdate(@Param("passCode") String passCode);

    List<UserSubscription> findByPassCodeIsNullAndPaymentStatusAndSubscriptionStatus(
            UserSubscription.PaymentStatus paymentStatus,
            UserSubscription.SubscriptionStatus subscriptionStatus);
}
