package com.urbanglide.auth.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.urbanglide.auth.entity.User;

@Service
public class EmailOtpService {

    private static final Duration OTP_TTL = Duration.ofMinutes(5);
    private static final Duration SEND_COOLDOWN = Duration.ofSeconds(60);
    private static final int MAX_ATTEMPTS = 5;

    private final ObjectProvider<JavaMailSender> mailSenders;
    private final String mailHost;
    private final String fromAddress;
    private final String localOtpCode;
    private final boolean localProfile;
    private final SecureRandom secureRandom = new SecureRandom();
    private final Map<String, PendingLogin> pendingLogins = new ConcurrentHashMap<>();
    private final Map<String, Instant> lastSentByEmail = new ConcurrentHashMap<>();

    public EmailOtpService(
            ObjectProvider<JavaMailSender> mailSenders,
            Environment environment,
            @Value("${spring.mail.host:}") String mailHost,
            @Value("${app.mail.from:}") String fromAddress,
            @Value("${app.auth.dev-otp-code:}") String localOtpCode) {
        this.mailSenders = mailSenders;
        this.mailHost = mailHost;
        this.fromAddress = fromAddress;
        this.localOtpCode = localOtpCode;
        this.localProfile = environment.acceptsProfiles(Profiles.of("local"));
    }

    public synchronized String requestCode(User user) {
        if (user.getEmail() == null || user.getEmail().isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Email verification is not configured for this account.");
        }

        String email = user.getEmail().trim().toLowerCase();
        if (localOtpCode.isBlank() || !localProfile) {
            ensureMailConfigured();
        }
        ensureSendAllowed(email);

        String challengeId = UUID.randomUUID().toString();
        String code;
        if (localProfile && !localOtpCode.isBlank()) {
            code = localOtpCode;
        } else {
            code = String.format("%06d", secureRandom.nextInt(1_000_000));
            sendCode(email, code);
        }

        Instant now = Instant.now();
        pendingLogins.put(challengeId, new PendingLogin(user.getUsername(), email, hash(challengeId, code), now.plus(OTP_TTL), 0));
        lastSentByEmail.put(email, now);
        removeExpired(now);
        return challengeId;
    }

    public synchronized void resendCode(String challengeId) {
        PendingLogin pending = findPending(challengeId);
        if (localOtpCode.isBlank() || !localProfile) {
            ensureMailConfigured();
        }
        ensureSendAllowed(pending.email());

        String code;
        if (localProfile && !localOtpCode.isBlank()) {
            code = localOtpCode;
        } else {
            code = String.format("%06d", secureRandom.nextInt(1_000_000));
            sendCode(pending.email(), code);
        }

        Instant now = Instant.now();
        pendingLogins.put(challengeId, new PendingLogin(
                pending.username(),
                pending.email(),
                hash(challengeId, code),
                now.plus(OTP_TTL),
                pending.attempts()));
        lastSentByEmail.put(pending.email(), now);
    }

    public synchronized String verifyCode(String challengeId, String code) {
        PendingLogin pending = findPending(challengeId);
        if (code == null || !code.matches("\\d{6}")) {
            recordFailedAttempt(challengeId, pending);
            throw invalidCode();
        }

        byte[] expected = HexFormat.of().parseHex(pending.codeHash());
        byte[] actual = HexFormat.of().parseHex(hash(challengeId, code));
        if (!MessageDigest.isEqual(expected, actual)) {
            recordFailedAttempt(challengeId, pending);
            throw invalidCode();
        }

        pendingLogins.remove(challengeId);
        return pending.username();
    }

    private void sendCode(String email, String code) {
        JavaMailSender mailSender = mailSenders.getIfAvailable();
        if (mailSender == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Email delivery is not configured. Set the auth service SMTP environment variables.");
        }
        SimpleMailMessage message = new SimpleMailMessage();
        if (!fromAddress.isBlank()) {
            message.setFrom(fromAddress);
        }
        message.setTo(email);
        message.setSubject("Your UrbanGlide sign-in code");
        message.setText("Your UrbanGlide verification code is " + code
                + ". It expires in 5 minutes. If you did not request this code, you can ignore this email.");
        try {
            mailSender.send(message);
        } catch (MailException exception) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "We could not send the verification email. Please try again later.", exception);
        }
    }

    private void ensureMailConfigured() {
        if (mailHost.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Email delivery is not configured. Set the auth service SMTP environment variables.");
        }
    }

    private void ensureSendAllowed(String email) {
        Instant lastSent = lastSentByEmail.get(email);
        if (lastSent != null && Instant.now().isBefore(lastSent.plus(SEND_COOLDOWN))) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Please wait before requesting another verification code.");
        }
    }

    private PendingLogin findPending(String challengeId) {
        PendingLogin pending = challengeId == null ? null : pendingLogins.get(challengeId);
        if (pending == null || !Instant.now().isBefore(pending.expiresAt())) {
            if (challengeId != null) {
                pendingLogins.remove(challengeId);
            }
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Your verification session expired. Please sign in again.");
        }
        return pending;
    }

    private void recordFailedAttempt(String challengeId, PendingLogin pending) {
        int attempts = pending.attempts() + 1;
        if (attempts >= MAX_ATTEMPTS) {
            pendingLogins.remove(challengeId);
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many incorrect codes. Please sign in again.");
        }
        pendingLogins.put(challengeId, new PendingLogin(
                pending.username(), pending.email(), pending.codeHash(), pending.expiresAt(), attempts));
    }

    private ResponseStatusException invalidCode() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "The verification code is invalid.");
    }

    private String hash(String challengeId, String code) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest((challengeId + ":" + code).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available.", exception);
        }
    }

    private void removeExpired(Instant now) {
        pendingLogins.entrySet().removeIf(entry -> !now.isBefore(entry.getValue().expiresAt()));
        lastSentByEmail.entrySet().removeIf(entry -> !now.isBefore(entry.getValue().plus(OTP_TTL)));
    }

    private record PendingLogin(
            String username,
            String email,
            String codeHash,
            Instant expiresAt,
            int attempts) {
    }
}
