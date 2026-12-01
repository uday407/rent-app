package com.rentapp.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_preferences")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserPreference {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(precision = 10, scale = 2)
    private BigDecimal budgetMin;

    @Column(precision = 10, scale = 2)
    private BigDecimal budgetMax;

    private String preferredCity;
    private String preferredArea;

    @Enumerated(EnumType.STRING)
    private User.OccupationType occupationType;

    private String workTiming;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private FoodPreference foodPreference = FoodPreference.NO_PREFERENCE;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private SleepSchedule sleepSchedule = SleepSchedule.NO_PREFERENCE;

    @Builder.Default
    private Boolean workFromHome = false;

    @Builder.Default
    private Boolean smoker = false;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private CleanlinessLevel cleanlinessLevel = CleanlinessLevel.MODERATE;

    @Column(length = 500)
    private String otherPreferences;

    // Optional cultural, language & house facing preferences
    private String languagesSpoken;          // e.g. "Telugu, Hindi, English"
    private String homeState;                // e.g. "Andhra Pradesh", "Karnataka"
    private String roommateRegionPreference; // ANYONE, ANDHRA_PRADESH, TELANGANA, KARNATAKA, TAMIL_NADU, SAME_STATE
    private String preferredFacing;          // ANY, EAST, NORTH, WEST, SOUTH, NORTH_EAST

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public enum FoodPreference { VEG, NON_VEG, VEGAN, NO_PREFERENCE }
    public enum SleepSchedule { EARLY_RISER, NIGHT_OWL, NO_PREFERENCE }
    public enum CleanlinessLevel { VERY_CLEAN, MODERATE, RELAXED }
}
