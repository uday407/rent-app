package com.rentapp.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "audit_media")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuditMedia {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id")
    private Booking booking;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "property_id")
    private Property property;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "uploaded_by")
    private User uploadedBy;

    @Column(nullable = false)
    private String photoUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PhotoType photoType;

    private String description;

    @Builder.Default
    private Boolean hiddenByAdmin = false;

    private String moderationReason;

    private String moderatedBy;

    @CreationTimestamp
    private LocalDateTime uploadedAt;

    public enum PhotoType {
        PROPERTY_LISTING,   // Landlord uploaded listing photos
        VERIFICATION,       // Agent uploaded verification photos
        MOVE_IN,            // Move-in condition photos
        MOVE_OUT,           // Move-out condition photos
        MAINTENANCE         // Maintenance ticket photos
    }
}
