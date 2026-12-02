package com.rentapp.repository;

import com.rentapp.entity.PasswordResetToken;
import com.rentapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, Long> {
    Optional<PasswordResetToken> findTopByUserAndUsedFalseOrderByCreatedAtDesc(User user);
    List<PasswordResetToken> findByUserAndUsedFalse(User user);
}
