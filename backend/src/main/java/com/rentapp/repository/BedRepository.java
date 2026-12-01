package com.rentapp.repository;

import com.rentapp.entity.Bed;
import com.rentapp.entity.Room;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface BedRepository extends JpaRepository<Bed, Long> {
    List<Bed> findByRoom(Room room);
    List<Bed> findByRoomId(Long roomId);
    List<Bed> findByRoomPropertyId(Long propertyId);
    List<Bed> findByStatus(Bed.BedStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM Bed b WHERE b.id = :id")
    Optional<Bed> findByIdWithLock(@Param("id") Long id);

    @Query("SELECT b FROM Bed b WHERE b.status = 'RESERVED' AND b.holdExpiresAt < :now")
    List<Bed> findExpiredHolds(@Param("now") LocalDateTime now);

    @Query("SELECT COUNT(b) FROM Bed b WHERE b.room.property.id = :propertyId AND b.status = 'AVAILABLE'")
    Long countAvailableBedsByProperty(@Param("propertyId") Long propertyId);

    @Query("SELECT COUNT(b) FROM Bed b WHERE b.room.property.id = :propertyId")
    Long countTotalBedsByProperty(@Param("propertyId") Long propertyId);

    @Query("SELECT COUNT(b) FROM Bed b WHERE b.room.property.id = :propertyId AND b.status = :status")
    Long countBedsByPropertyAndStatus(@Param("propertyId") Long propertyId, @Param("status") Bed.BedStatus status);

    @Query("SELECT MIN(b.monthlyRent) FROM Bed b WHERE b.room.property.id = :propertyId")
    BigDecimal findMinRentByProperty(@Param("propertyId") Long propertyId);
}
