package com.rentapp.repository;

import com.rentapp.entity.Lease;
import com.rentapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LeaseRepository extends JpaRepository<Lease, Long> {
    List<Lease> findByTenantOrderByCreatedAtDesc(User tenant);
    List<Lease> findByLandlordOrderByCreatedAtDesc(User landlord);
    List<Lease> findAllByOrderByCreatedAtDesc();
    Optional<Lease> findByBookingId(Long bookingId);
    List<Lease> findByBedIdAndStatusIn(Long bedId, List<Lease.LeaseStatus> statuses);
    boolean existsByBedRoomPropertyId(Long propertyId);
}
