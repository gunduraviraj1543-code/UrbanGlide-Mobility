package com.urbanglide.auth.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.io.InputStream;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import jakarta.mail.internet.MimeMessage;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.core.env.Environment;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.server.ResponseStatusException;

import com.urbanglide.auth.entity.User;

class EmailOtpServiceTests {

    private final CapturingMailSender mailSender = new CapturingMailSender();
    private Environment environment;
    private EmailOtpService service;

    @BeforeEach
    void setUp() {
        StaticListableBeanFactory beanFactory = new StaticListableBeanFactory();
        beanFactory.addBean("mailSender", mailSender);
        ObjectProvider<JavaMailSender> mailSenders = beanFactory.getBeanProvider(JavaMailSender.class);
        environment = new MockEnvironment();
        service = new EmailOtpService(mailSenders, environment, "smtp.example.com", "noreply@example.com", "");
    }

    @Test
    void acceptsFixedCodeOnlyWithLocalProfile() {
        environment = new MockEnvironment();
        ((MockEnvironment) environment).setActiveProfiles("local");
        service = new EmailOtpService(
                mailSenders(),
                environment,
                "",
                "",
                "123456");

        String challengeId = service.requestCode(user());

        assertEquals("rider", service.verifyCode(challengeId, "123456"));
        assertThrows(ResponseStatusException.class, () -> service.verifyCode(challengeId, "654321"));
    }

    @Test
    void rejectsFixedCodeOutsideLocalProfile() {
        service = new EmailOtpService(
                mailSenders(),
                environment,
                "",
                "",
                "123456");

        ResponseStatusException unavailable = assertThrows(
                ResponseStatusException.class,
                () -> service.requestCode(user()));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, unavailable.getStatusCode());
    }

    private ObjectProvider<JavaMailSender> mailSenders() {
        StaticListableBeanFactory beanFactory = new StaticListableBeanFactory();
        beanFactory.addBean("mailSender", mailSender);
        return beanFactory.getBeanProvider(JavaMailSender.class);
    }

    @Test
    void sendsAndConsumesOneTimeCode() {
        String challengeId = service.requestCode(user());
        String code = codeFromEmail();

        assertEquals("rider", service.verifyCode(challengeId, code));
        ResponseStatusException replay = assertThrows(
                ResponseStatusException.class,
                () -> service.verifyCode(challengeId, code));
        assertEquals(HttpStatus.UNAUTHORIZED, replay.getStatusCode());
    }

    @Test
    void limitsIncorrectCodesAndInvalidatesChallenge() {
        String challengeId = service.requestCode(user());
        String incorrectCode = codeFromEmail().equals("000000") ? "000001" : "000000";

        for (int attempt = 0; attempt < 4; attempt++) {
            ResponseStatusException invalid = assertThrows(
                    ResponseStatusException.class,
                    () -> service.verifyCode(challengeId, incorrectCode));
            assertEquals(HttpStatus.UNAUTHORIZED, invalid.getStatusCode());
        }

        ResponseStatusException blocked = assertThrows(
                ResponseStatusException.class,
                () -> service.verifyCode(challengeId, incorrectCode));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, blocked.getStatusCode());
    }

    @Test
    void preventsImmediateResend() {
        String challengeId = service.requestCode(user());

        ResponseStatusException limited = assertThrows(
                ResponseStatusException.class,
                () -> service.resendCode(challengeId));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, limited.getStatusCode());
    }

    private User user() {
        User user = new User();
        user.setUsername("rider");
        user.setEmail("rider@example.com");
        return user;
    }

    private String codeFromEmail() {
        Matcher matcher = Pattern.compile("code is (\\d{6})\\.")
                .matcher(mailSender.lastMessage.getText());
        if (!matcher.find()) {
            throw new AssertionError("Email did not contain a six-digit verification code.");
        }
        return matcher.group(1);
    }

    private static class CapturingMailSender implements JavaMailSender {
        private SimpleMailMessage lastMessage;

        @Override
        public void send(SimpleMailMessage message) {
            lastMessage = message;
        }

        @Override
        public void send(SimpleMailMessage... messages) {
            lastMessage = messages[messages.length - 1];
        }

        @Override
        public MimeMessage createMimeMessage() {
            throw new UnsupportedOperationException();
        }

        @Override
        public MimeMessage createMimeMessage(InputStream contentStream) {
            throw new UnsupportedOperationException();
        }

        @Override
        public void send(MimeMessage mimeMessage) {
            throw new UnsupportedOperationException();
        }

        @Override
        public void send(MimeMessage... mimeMessages) {
            throw new UnsupportedOperationException();
        }
    }
}
