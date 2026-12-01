package com.rentapp.repository;

import com.rentapp.entity.AuditMedia;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AuditMediaRepository extends JpaRepository<AuditMedia, Long> {
    List<AuditMedia> findByBookingIdOrderByUploadedAtDesc(Long bookingId);
    List<AuditMedia> findByPropertyIdOrderByUploadedAtDesc(Long propertyId);
    List<AuditMedia> findAllByOrderByUploadedAtDesc();
}
