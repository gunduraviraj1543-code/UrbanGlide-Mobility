package com.urbanglide.auth.controller;

import java.util.Map;
import java.util.Objects;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.urbanglide.auth.JWTService;
import com.urbanglide.auth.entity.User;
import com.urbanglide.auth.service.EmailOtpService;
import com.urbanglide.auth.service.UserService;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final UserService userService;
    private final JWTService jwtService;
    private final EmailOtpService emailOtpService;

    public AuthController(UserService userService, JWTService jwtService, EmailOtpService emailOtpService) {
        this.userService = userService;
        this.jwtService = jwtService;
        this.emailOtpService = emailOtpService;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(
            @RequestBody Map<String, String> request) {

        String fullName = required(request, "fullName");
        String email = required(request, "email").toLowerCase();
        String phone = required(request, "phone");
        String username = required(request, "username");
        String password = required(request, "password");
        String role = required(request, "role");

        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPhone(phone);
        user.setUsername(username);
        user.setPassword(password);
        user.setRole(role);

        User registeredUser = userService.register(user);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", registeredUser.getId(),
                "fullName", registeredUser.getFullName(),
                "email", registeredUser.getEmail(),
                "phone", registeredUser.getPhone(),
                "username", registeredUser.getUsername(),
                "role", registeredUser.getRole()));
    }

    @GetMapping("/user/{username}")
    public ResponseEntity<Map<String, Object>> getUser(
            @PathVariable String username) {

        return userService.findByIdentity(username)
                .map(user -> ResponseEntity.ok(Map.<String, Object>of(
                        "id", user.getId(),
                        "fullName", user.getFullName() == null ? "" : user.getFullName(),
                        "email", user.getEmail() == null ? "" : user.getEmail(),
                        "phone", user.getPhone() == null ? "" : user.getPhone(),
                        "username", user.getUsername(),
                        "role", user.getRole())))
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody Map<String, String> request) {

        String identity = request.getOrDefault("identity", request.get("username"));
        String password = request.get("password");
        if (identity == null || identity.isBlank() || password == null || password.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Username/email and password are required.");
        }

        User user = userService.findByIdentity(identity.trim())
                .filter(account -> Objects.equals(account.getPassword(), password))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid username/email or password."));
        String challengeId = emailOtpService.requestCode(user);
        return ResponseEntity.ok(Map.of(
                "message", "Verification code sent to your registered email address.",
                "challengeId", challengeId,
                "expiresInSeconds", 300));
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<Map<String, String>> verifyOtp(
            @RequestBody Map<String, String> request) {
        String challengeId = required(request, "challengeId");
        String code = required(request, "otp");
        String username = emailOtpService.verifyCode(challengeId, code);
        return ResponseEntity.ok(Map.of(
                "message", "Login successful",
                "token", jwtService.generateToken(username)));
    }

    @PostMapping("/resend-otp")
    public ResponseEntity<Map<String, String>> resendOtp(
            @RequestBody Map<String, String> request) {
        emailOtpService.resendCode(required(request, "challengeId"));
        return ResponseEntity.ok(Map.of("message", "A new verification code was sent to your registered email address."));
    }

    private String required(Map<String, String> request, String field) {
        String value = request.get(field);
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is required.");
        }
        return value.trim();
    }
}