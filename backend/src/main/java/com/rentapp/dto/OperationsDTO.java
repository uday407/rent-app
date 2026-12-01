package com.rentapp.dto;

import com.rentapp.entity.AuditMedia;
import com.rentapp.entity.Dispute;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

public class OperationsDTO {

    @Data
    public static class VisitRequest {
        @NotNull
        private Long propertyId;
        @NotBlank
        private String preferredDate;
        @NotBlank
        private String preferredSlot;
        private String notes;
    }

    @Data
    public static class VisitResponse {
        private Long id;
        private Long propertyId;
        private String propertyName;
        private String propertyArea;
        private Long tenantId;
        private String tenantName;
        private String preferredDate;
        private String preferredSlot;
        private String status;
        private String notes;
        private String createdAt;
    }

    @Data
    public static class MediaCreateRequest {
        private Long bookingId;
        private Long propertyId;
        @NotBlank
        private String photoUrl;
        @NotNull
        private AuditMedia.PhotoType photoType;
        private String description;
    }

    @Data
    public static class MediaResponse {
        private Long id;
        private Long bookingId;
        private Long propertyId;
        private String uploadedByName;
        private String uploadedByRole;
        private String photoUrl;
        private String photoType;
        private String description;
        private String uploadedAt;
        private Boolean hiddenByAdmin;
        private String moderationReason;
        private String moderatedBy;
    }

    @Data
    public static class DisputeRequest {
        @NotNull
        private Long bookingId;
        @NotBlank
        private String title;
        @NotBlank
        private String description;
        private BigDecimal disputedAmount;
    }

    @Data
    public static class DisputeResolveRequest {
        @NotNull
        private Dispute.DisputeStatus status;
        @NotBlank
        private String adminResolutionNotes;
    }

    @Data
    public static class DisputeResponse {
        private Long id;
        private Long bookingId;
        private String propertyName;
        private String bedNumber;
        private Long raisedById;
        private String raisedByName;
        private String title;
        private String description;
        private BigDecimal disputedAmount;
        private String status;
        private String adminResolutionNotes;
        private String createdAt;
        private String resolvedAt;
    }

    @Data
    public static class NotificationResponse {
        private Long id;
        private String title;
        private String message;
        private String type;
        private Boolean isRead;
        private String createdAt;
    }

    @Data
    public static class AuditLogResponse {
        private Long id;
        private String actorEmail;
        private String actorRole;
        private String action;
        private String targetType;
        private Long targetId;
        private String details;
        private String createdAt;
    }
}
