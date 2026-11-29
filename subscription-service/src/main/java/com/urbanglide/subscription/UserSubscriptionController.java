
package com.urbanglide.subscription;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/subscriptions")
public class UserSubscriptionController {

    private final UserSubscriptionService service;

    public UserSubscriptionController(UserSubscriptionService service) {
        this.service = service;
    }

    @PostMapping("/purchase")
    @ResponseStatus(HttpStatus.CREATED)
    public UserSubscription purchaseSubscription(
            @RequestParam String username,
            @RequestParam Long planId) {
        return service.purchaseSubscription(username, planId);
    }

    @GetMapping("/user/{username}")
    public List<UserSubscription> getUserSubscriptions(
            @PathVariable String username) {
        return service.getUserSubscriptions(username);
    }

    // College demonstration only: simulates successful payment.
    @PostMapping("/demo-payment/{subscriptionId}")
    public UserSubscription simulateSuccessfulPayment(
            @PathVariable Long subscriptionId,
            @RequestParam(defaultValue = "UPI") String paymentMethod) {
        return service.simulateSuccessfulPayment(subscriptionId, paymentMethod);
    }

    @PostMapping("/validate-pass")
    public PassQuote validatePass(@RequestBody PassRequest request) {
        return service.validatePass(request);
    }

    @PostMapping("/redeem-pass")
    public PassQuote redeemPass(@RequestBody PassRequest request) {
        return service.redeemPass(request);
    }
}
