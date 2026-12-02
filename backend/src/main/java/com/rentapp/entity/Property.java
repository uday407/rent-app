package com.rentapp.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.List;

@Entity
@Table(
    name = "properties",
    indexes = {
        @Index(name = "idx_properties_status_city", columnList = "status, city"),
        @Index(name = "idx_properties_area", columnList = "area"),
        @Index(name = "idx_properties_landlord", columnList = "landlord_id")
    }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Property {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "landlord_id", nullable = false)
    private User landlord;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "agent_id")
    private User agent;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String addressLine;

    @Column(nullable = false)
    private String city;

    @Column(nullable = false)
    private String area;

    private String pincode;

    private String landmark;

    private Double latitude;
    private Double longitude;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private PropertyType propertyType = PropertyType.SHARED_FLAT;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private FurnishingType furnishing = FurnishingType.FULLY_FURNISHED;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private PropertyStatus status = PropertyStatus.PENDING_VERIFICATION;

    private Boolean pausedByAdmin;

    @Column(length = 2000)
    private String description;

    @Column(length = 1000)
    private String amenities;

    @Column(length = 1000)
    private String houseRules;

    @Column(length = 2000)
    private String verificationNotes;

    private LocalDateTime verifiedAt;

    private String coverPhotoUrl;

    @Column(length = 4000)
    private String photoUrls; // Comma-separated house gallery photos

    @Column(length = 1500)
    private String houseItems; // Appliances & furniture provided (e.g. Fridge, Washing Machine, Water Purifier)

    // Vastu / Facing & PG/Flat lifestyle policies (optional)
    private String houseFacing;      // EAST, NORTH, WEST, SOUTH, NORTH_EAST
    private String genderPreference; // CO_ED, BOYS_ONLY, GIRLS_ONLY
    private String foodPolicy;       // SELF_COOKING, MEALS_INCLUDED, BOTH

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "property", cascade = CascadeType.ALL)
    private List<Room> rooms;

    public enum PropertyStatus {
        PENDING_VERIFICATION,
        VERIFIED,
        APPROVED,
        REJECTED,
        INACTIVE
    }

    public enum PropertyType {
        SHARED_FLAT, PG_HOSTEL, CO_LIVING, STUDIO
    }

    public enum FurnishingType {
        FULLY_FURNISHED, SEMI_FURNISHED, UNFURNISHED
    }
}
