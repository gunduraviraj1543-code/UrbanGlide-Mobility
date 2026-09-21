package com.urbanglide.auth.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.urbanglide.auth.JWTService;
import com.urbanglide.auth.entity.User;
import com.urbanglide.auth.service.UserService;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final UserService userService;
    private final JWTService jwtService;

    public AuthController(UserService userService, JWTService jwtService) {
        this.userService = userService;
        this.jwtService = jwtService;
    }

    @PostMapping("/register")
    public ResponseEntity<User> register(
            @RequestBody Map<String, String> request) {

        User user = new User();

        user.setUsername(request.get("username"));
        user.setPassword(request.get("password"));
        user.setRole(request.get("role"));

        return ResponseEntity.ok(userService.register(user));
    }

    @GetMapping("/user/{username}")
    public ResponseEntity<User> getUser(
            @PathVariable String username) {

        return userService.findByUsername(username)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody Map<String, String> request) {

        String username = request.get("username");
        String password = request.get("password");

        return userService.findByUsername(username)
                .map(user -> {

                    if (user.getPassword().equals(password)) {

                        String token = jwtService.generateToken(username);

                        return ResponseEntity.ok(
                                Map.of(
                                        "message", "Login successful",
                                        "token", token
                                )
                        );
                    }

                    return ResponseEntity.status(401)
                            .body(Map.of("message", "Invalid password"));
                })
                .orElse(
                        ResponseEntity.status(401)
                                .body(Map.of("message", "User not found"))
                );
    }
}