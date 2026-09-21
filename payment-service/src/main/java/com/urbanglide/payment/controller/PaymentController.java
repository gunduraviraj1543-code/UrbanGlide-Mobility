package com.urbanglide.payment.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.urbanglide.payment.entity.Payment;
import com.urbanglide.payment.service.PaymentService;

@RestController
@RequestMapping("/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/process")
    public ResponseEntity<Payment> processPayment(
            @RequestBody Payment payment) {

        return ResponseEntity.ok(
                paymentService.processPayment(payment)
        );
    }

    @GetMapping
    public ResponseEntity<List<Payment>> getAllPayments() {
        return ResponseEntity.ok(
                paymentService.getAllPayments()
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<Payment> getPaymentById(
            @PathVariable Long id) {

        return ResponseEntity.ok(
                paymentService.getPaymentById(id)
        );
    }

    @GetMapping("/ride/{rideId}")
    public ResponseEntity<List<Payment>> getPaymentsByRideId(
            @PathVariable Long rideId) {

        return ResponseEntity.ok(
                paymentService.getPaymentsByRideId(rideId)
        );
    }

    @GetMapping("/user/{username}")
    public ResponseEntity<List<Payment>> getPaymentsByUsername(
            @PathVariable String username) {

        return ResponseEntity.ok(
                paymentService.getPaymentsByUsername(username)
        );
    }
}