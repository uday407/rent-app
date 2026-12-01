package com.rentapp.dto;

import com.rentapp.entity.User;
import com.rentapp.entity.UserPreference;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

public class RoommateDTO {

    @Data
    public static class PreferenceRequest {
        private BigDecimal budgetMin;
        private BigDecimal budgetMax;
        private String preferredCity;
        private String preferredArea;
        private User.OccupationType occupationType;
        private String workTiming;
        private UserPreference.FoodPreference foodPreference;
        private UserPreference.SleepSchedule sleepSchedule;
        private Boolean workFromHome;
        private Boolean smoker;
        private UserPreference.CleanlinessLevel cleanlinessLevel;
        private String otherPreferences;
        private String languagesSpoken;
        private String homeState;
        private String roommateRegionPreference;
        private String preferredFacing;
    }

    @Data
    public static class PreferenceResponse {
        private Long userId;
        private String fullName;
        private BigDecimal budgetMin;
        private BigDecimal budgetMax;
        private String preferredCity;
        private String preferredArea;
        private String occupationType;
        private String workTiming;
        private String foodPreference;
        private String sleepSchedule;
        private Boolean workFromHome;
        private Boolean smoker;
        private String cleanlinessLevel;
        private String otherPreferences;
        private String languagesSpoken;
        private String homeState;
        private String roommateRegionPreference;
        private String preferredFacing;
    }

    @Data
    public static class MatchResponse {
        private Long userId;
        private String fullName;
        private String occupationType;
        private String preferredCity;
        private String preferredArea;
        private BigDecimal budgetMin;
        private BigDecimal budgetMax;
        private String foodPreference;
        private String sleepSchedule;
        private Boolean workFromHome;
        private Boolean smoker;
        private String cleanlinessLevel;
        private String languagesSpoken;
        private String homeState;
        private String roommateRegionPreference;
        private String preferredFacing;
        private String aadhaarStatus;
        private int compatibilityScore;
        private List<String> matchReasons;
        private String disclaimer;
        private Long connectRequestId;
        private String connectStatus;
    }

    @Data
    public static class ConnectPayload {
        @NotNull
        private Long receiverId;
        private String introMessage;
    }

    @Data
    public static class ConnectResponse {
        private Long id;
        private Long senderId;
        private String senderName;
        private Long receiverId;
        private String receiverName;
        private String status;
        private String introMessage;
        private String createdAt;
    }

    @Data
    public static class ChatPayload {
        @NotBlank
        private String content;
    }

    @Data
    public static class ChatResponse {
        private Long id;
        private Long connectRequestId;
        private Long senderId;
        private String senderName;
        private Long receiverId;
        private String content;
        private String createdAt;
    }
}
