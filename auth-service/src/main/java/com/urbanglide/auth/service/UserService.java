package com.urbanglide.auth.service;

import java.util.Optional;

import org.springframework.stereotype.Service;

import com.urbanglide.auth.entity.User;
import com.urbanglide.auth.repository.UserRepository;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User register(User user) {
        return userRepository.save(user);
    }

    public Optional<User> findByUsername(String username) {
        return userRepository.findByUsername(username);
    }
}