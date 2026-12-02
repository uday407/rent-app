package com.rentapp.repository;

import com.rentapp.entity.Booking;
import com.rentapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface BookingRepository extends JpaRepository<Booking, Long> {
    List<Booking> findByTenantOrderByCreatedAtDesc(User tenant);
    List<Booking> findByTenant(User tenant);
    List<Booking> findByStatus(Booking.BookingStatus status);
    List<Booking> findByBedRoomPropertyLandlordOrderByCreatedAtDesc(User landlord);
    List<Booking> findAllByOrderByCreatedAtDesc();

    boolean existsByBedRoomPropertyId(Long propertyId);

    @Query("SELECT b FROM Booking b WHERE b.status = 'HOLD' AND b.holdExpiresAt < :now")
    List<Booking> findExpiredHolds(@Param("now") LocalDateTime now);
}
