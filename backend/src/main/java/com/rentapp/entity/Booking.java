package com.rentapp.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "bookings",
    indexes = {
        @Index(name = "idx_bookings_tenant", columnList = "tenant_id"),
        @Index(name = "idx_bookings_bed_status", columnList = "bed_id, status"),
        @Index(name = "idx_bookings_hold_expiry", columnList = "status, hold_expires_at")
    }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private User tenant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bed_id", nullable = false)
    private Bed bed;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private BookingStatus status = BookingStatus.HOLD;

    // 15-minute hold window
    private LocalDateTime holdExpiresAt;

    private LocalDateTime confirmedAt;
    private LocalDateTime moveInDate;
    private LocalDateTime moveOutDate;

    private String notes;

    @Builder.Default
    private Boolean depositPaid = false;

    private String depositTransactionId;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public enum BookingStatus {
        HOLD,       // 15-minute temporary hold
        CONFIRMED,  // Booking confirmed
        ACTIVE,     // Tenant has moved in
        NOTICE,     // Tenant submitted notice to vacate
        COMPLETED,  // Move-out done
        EXPIRED,    // Hold expired without confirmation
        CANCELLED   // Cancelled by tenant or admin
    }
}
