package com.rentapp.dto;

import com.rentapp.entity.Property;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

public class PropertyDTO {

    @Data
    public static class CreateRequest {
        @NotBlank(message = "Property name is required")
        private String name;

        @NotBlank(message = "Address is required")
        private String addressLine;

        @NotBlank(message = "City is required")
        private String city;

        @NotBlank(message = "Area is required")
        private String area;

        private String pincode;
        private String landmark;
        private Double latitude;
        private Double longitude;
        private Property.PropertyType propertyType;
        private Property.FurnishingType furnishing;
        private String description;
        private String amenities;
        private String houseRules;
        private String coverPhotoUrl;
        private String photoUrls;
        private String houseItems;
        private String houseFacing;
        private String genderPreference;
        private String foodPolicy;
    }

    @Data
    public static class Response {
        private Long id;
        private String name;
        private String addressLine;
        private String city;
        private String area;
        private String pincode;
        private String landmark;
        private Double latitude;
        private Double longitude;
        private String propertyType;
        private String furnishing;
        private String status;
        private String description;
        private String amenities;
        private String houseRules;
        private String verificationNotes;
        private String verifiedAt;
        private String verifiedByAgentName;
        private String coverPhotoUrl;
        private String photoUrls;
        private String houseItems;
        private String houseFacing;
        private String genderPreference;
        private String foodPolicy;
        private Long landlordId;
        private String landlordName;
        private Long totalBeds;
        private Long availableBeds;
        private Long reservedBeds;
        private Long occupiedBeds;
        private BigDecimal minRent;
        private String createdAt;
        private List<RoomDTO.Response> rooms;
    }

    @Data
    public static class MediaItemsUpdateRequest {
        private String coverPhotoUrl;
        private String photoUrls;
        private String houseItems;
        private String amenities;
        private String addressLine;
        private String area;
        private String city;
        private String pincode;
        private Double latitude;
        private Double longitude;
    }

    @Data
    public static class VerificationRequest {
        private Boolean addressVerified;
        private Boolean amenitiesVerified;
        private Boolean roomCountVerified;
        @NotBlank(message = "Verification notes are required")
        private String verificationNotes;
        private String photoUrl;
        private Boolean approveForAdminReview;
    }
}
