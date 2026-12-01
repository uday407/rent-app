package com.rentapp.repository;

import com.rentapp.entity.User;
import com.rentapp.entity.UserPreference;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserPreferenceRepository extends JpaRepository<UserPreference, Long> {
    Optional<UserPreference> findByUser(User user);
    Optional<UserPreference> findByUserId(Long userId);
    List<UserPreference> findByUserIdNot(Long userId);
}
