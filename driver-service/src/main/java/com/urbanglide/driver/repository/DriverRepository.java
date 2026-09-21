package com.urbanglide.driver.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.urbanglide.driver.entity.Driver;

public interface DriverRepository extends JpaRepository<Driver, Long> {

    List<Driver> findByAvailableTrue();
}