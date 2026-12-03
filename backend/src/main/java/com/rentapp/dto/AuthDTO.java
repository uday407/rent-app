package com.rentapp.dto;

import com.rentapp.entity.User;
import com.rentapp.entity.UserPreference;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

public class AuthDTO {

    @Data
    public static class RegisterRequest {
        @NotBlank(message = "Full name is required")
        private String fullName;

        @Email(message = "Valid email is required")
        @NotBlank(message = "Email is required")
        private String email;

        @NotBlank(message = "Password is required")
        @Size(min = 6, message = "Password must be at least 6 characters")
        private String password;

        @NotNull(message = "Role is required")
        private User.Role role;

        private String phone;
        private User.OccupationType occupationType;
        private String preferredLocation;
        private String bio;
        private String profilePhoto;

        private String gender;
        private String city;
        private String area;
        private String emergencyContactName;
        private String emergencyContactPhone;

        // Landlord fields
        private String businessName;
        private String upiId;
        private String kycIdType;
        private String kycIdLast4;

        // Field Agent fields
        private String serviceAreas;

        // Tenant initial preferences (customized at signup)
        private BigDecimal budgetMin;
        private BigDecimal budgetMax;
        private String workTiming;
        private UserPreference.FoodPreference foodPreference;
        private UserPreference.SleepSchedule sleepSchedule;
        private Boolean workFromHome;
        private Boolean smoker;
        private UserPreference.CleanlinessLevel cleanlinessLevel;
        private String otherPreferences;
        private String aadhaarLast4;
        private String aadhaarDocUrl;
        private String languagesSpoken;
        private String homeState;
        private String roommateRegionPreference;
        private String preferredFacing;
    }

    @Data
    public static class UpdateProfileRequest {
        private String fullName;
        private String phone;
        private User.OccupationType occupationType;
        private String preferredLocation;
        private String bio;
        private String profilePhoto;
        private String gender;
        private String city;
        private String area;
        private String emergencyContactName;
        private String emergencyContactPhone;
        private String businessName;
        private String upiId;
        private String kycIdType;
        private String kycIdLast4;
        private String serviceAreas;
        private String aadhaarLast4;
        private String aadhaarDocUrl;
        private String languagesSpoken;
        private String homeState;
    }

    @Data
    public static class LoginRequest {
        @NotBlank(message = "Email or phone number is required")
        private String email;

        @NotBlank
        private String password;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AuthResponse {
        private String token;
        @Builder.Default
        private String tokenType = "Bearer";
        private Long userId;
        private String email;
        private String fullName;
        private String phone;
        private String role;
        private String occupationType;
        private String preferredLocation;
        private String city;
        private String area;
        private String bio;
        private String profilePhoto;
        private String gender;
        private String businessName;
        private String upiId;
        private String serviceAreas;
        private String aadhaarLast4;
        private String aadhaarDocUrl;
        private String aadhaarStatus;
        private String languagesSpoken;
        private String homeState;
        private Boolean profileCompleted;

        public AuthResponse(String token, Long userId, String email, String fullName, String role) {
            this.token = token;
            this.tokenType = "Bearer";
            this.userId = userId;
            this.email = email;
            this.fullName = fullName;
            this.role = role;
        }
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UserSummary {
        private Long id;
        private String fullName;
        private String email;
        private String phone;
        private String role;
        private String status;
        private String occupationType;
        private String preferredLocation;
        private String city;
        private String area;
        private String gender;
        private String bio;
        private String profilePhoto;
        private String emergencyContactName;
        private String emergencyContactPhone;
        private String businessName;
        private String upiId;
        private String kycIdType;
        private String kycIdLast4;
        private String serviceAreas;
        private String aadhaarLast4;
        private String aadhaarDocUrl;
        private String aadhaarStatus;
        private String languagesSpoken;
        private String homeState;
        private Boolean profileCompleted;
        private String createdAt;
    }

    @Data
    public static class ChangePasswordRequest {
        @NotBlank(message = "Current password is required")
        private String currentPassword;

        @NotBlank(message = "New password is required")
        @Size(min = 6, message = "New password must be at least 6 characters")
        private String newPassword;
    }

    @Data
    public static class ForgotPasswordRequest {
        @Email(message = "Valid email is required")
        @NotBlank(message = "Email is required")
        private String email;
    }

    @Data
    public static class ResetPasswordRequest {
        @Email(message = "Valid email is required")
        @NotBlank(message = "Email is required")
        private String email;

        @NotBlank(message = "Verification code (OTP) is required")
        private String otp;

        @NotBlank(message = "New password is required")
        @Size(min = 6, message = "New password must be at least 6 characters")
        private String newPassword;
    }

    @Data
    public static class AdminResetPasswordRequest {
        @NotBlank(message = "New password is required")
        @Size(min = 6, message = "New password must be at least 6 characters")
        private String newPassword;
    }

    @Data
    public static class ChangeEmailRequest {
        @NotBlank(message = "Current password is required")
        private String currentPassword;

        @Email(message = "Valid new email is required")
        @NotBlank(message = "New email is required")
        private String newEmail;
    }

    @Data
    public static class AdminUpdateEmailRequest {
        @Email(message = "Valid new email is required")
        @NotBlank(message = "New email is required")
        private String newEmail;
    }

    @Data
    public static class AdminCreateUserRequest {
        @NotBlank(message = "Full name is required")
        private String fullName;

        @Email(message = "Valid email is required")
        @NotBlank(message = "Email is required")
        private String email;

        private String phone;

        @NotBlank(message = "Password is required")
        @Size(min = 6, message = "Password must be at least 6 characters")
        private String password;

        @NotNull(message = "Role is required")
        private User.Role role;
    }
}
