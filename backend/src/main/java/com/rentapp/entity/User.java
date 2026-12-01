package com.rentapp.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private String fullName;

    private String phone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private UserStatus status = UserStatus.ACTIVE;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private OccupationType occupationType = OccupationType.WORKING_PROFESSIONAL;

    private String preferredLocation;

    private String bio;

    private String profilePhoto;

    private String gender;
    private String city;
    private String area;
    private String emergencyContactName;
    private String emergencyContactPhone;

    // Landlord payout & business customization
    private String businessName;
    private String upiId;
    private String kycIdType;
    private String kycIdLast4;

    // Field agent customization
    private String serviceAreas;

    // Optional tenant Aadhaar verification & roommate cultural preferences
    private String aadhaarLast4;
    private String aadhaarDocUrl;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private AadhaarStatus aadhaarStatus = AadhaarStatus.UNVERIFIED;

    private String languagesSpoken; // e.g. "Telugu, Hindi, English"
    private String homeState;       // e.g. "Andhra Pradesh", "Karnataka", "Telangana"

    @Builder.Default
    private Boolean profileCompleted = false;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public enum Role {
        TENANT, LANDLORD, FIELD_AGENT, ADMIN
    }

    public enum UserStatus {
        ACTIVE, INACTIVE, SUSPENDED
    }

    public enum OccupationType {
        STUDENT, WORKING_PROFESSIONAL, OTHER
    }

    public enum AadhaarStatus {
        UNVERIFIED, SUBMITTED, VERIFIED, REJECTED
    }
}
