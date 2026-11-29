package com.urbanglide.auth.service;

import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.urbanglide.auth.entity.User;
import com.urbanglide.auth.repository.UserRepository;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User register(User user) {
        if (userRepository.findByUsername(user.getUsername()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "That username is already registered.");
        }
        if (userRepository.findByEmailIgnoreCase(user.getEmail()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "That email address is already registered.");
        }
        if (userRepository.findByPhone(user.getPhone()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "That mobile number is already registered.");
        }
        return userRepository.save(user);
    }

    public Optional<User> findByUsername(String username) {
        return userRepository.findByUsername(username);
    }

    public Optional<User> findByIdentity(String identity) {
        return userRepository.findByUsername(identity)
                .or(() -> userRepository.findByEmailIgnoreCase(identity))
                .or(() -> userRepository.findByPhone(identity));
    }
}