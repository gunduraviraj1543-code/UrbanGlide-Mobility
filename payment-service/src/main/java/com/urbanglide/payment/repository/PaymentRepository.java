package com.urbanglide.payment.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.urbanglide.payment.entity.Payment;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    List<Payment> findByRideId(Long rideId);

    List<Payment> findByUsername(String username);
}