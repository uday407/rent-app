package com.rentapp.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Entity
@Table(
    name = "leases",
    indexes = {
        @Index(name = "idx_leases_tenant", columnList = "tenant_id"),
        @Index(name = "idx_leases_landlord", columnList = "landlord_id")
    }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Lease {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private User tenant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "landlord_id", nullable = false)
    private User landlord;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bed_id", nullable = false)
    private Bed bed;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal monthlyRent;

    @Column(precision = 10, scale = 2)
    private BigDecimal depositAmount;

    @Column(nullable = false)
    private LocalDate startDate;

    private LocalDate endDate;

    @Builder.Default
    private Integer noticePeriodDays = 30;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private LeaseStatus status = LeaseStatus.ACTIVE;

    private LocalDate noticeSubmittedDate;

    private LocalDate expectedMoveOutDate;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "lease", cascade = CascadeType.ALL)
    private List<RentPayment> rentPayments;

    public enum LeaseStatus {
        ACTIVE, NOTICE_PERIOD, TERMINATED, COMPLETED
    }
}
