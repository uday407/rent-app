package com.rentapp.repository;

import com.rentapp.entity.Dispute;
import com.rentapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DisputeRepository extends JpaRepository<Dispute, Long> {
    List<Dispute> findByRaisedByOrderByCreatedAtDesc(User user);
    List<Dispute> findByBookingIdOrderByCreatedAtDesc(Long bookingId);
    List<Dispute> findAllByOrderByCreatedAtDesc();
}
