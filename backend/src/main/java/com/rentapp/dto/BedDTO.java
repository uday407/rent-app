package com.rentapp.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

public class BedDTO {

    @Data
    public static class CreateRequest {
        @NotNull(message = "Room ID is required")
        private Long roomId;

        @NotBlank(message = "Bed number is required")
        private String bedNumber;

        @NotNull(message = "Monthly rent is required")
        @DecimalMin("500.0")
        private BigDecimal monthlyRent;

        private BigDecimal depositAmount;
        private String description;
        private String photoUrl;
        private String photoUrls;
        private String includedItems;
    }

    @Data
    public static class UpdateMediaItemsRequest {
        private String photoUrl;
        private String photoUrls;
        private String includedItems;
        private String description;
    }

    @Data
    public static class UpdatePricingRequest {
        @NotNull(message = "Monthly rent is required")
        @DecimalMin("500.0")
        private BigDecimal monthlyRent;

        @DecimalMin("0.0")
        private BigDecimal depositAmount;

        private Boolean updateActiveLease;
    }

    @Data
    public static class Response {
        private Long id;
        private String bedNumber;
        private BigDecimal monthlyRent;
        private BigDecimal depositAmount;
        private String status;
        private Long roomId;
        private String roomNumber;
        private Long propertyId;
        private String propertyName;
        private String holdExpiresAt;
        private String availableFrom;
        private String description;
        private String photoUrl;
        private String photoUrls;
        private String includedItems;
        private String occupantSummary;
    }
}
