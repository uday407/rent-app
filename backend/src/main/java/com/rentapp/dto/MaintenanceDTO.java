package com.rentapp.dto;

import com.rentapp.entity.MaintenanceTicket;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

public class MaintenanceDTO {

    @Data
    public static class CreateRequest {
        @NotNull(message = "Property ID is required")
        private Long propertyId;
        private Long bedId;

        @NotBlank(message = "Title is required")
        private String title;

        @NotBlank(message = "Description is required")
        private String description;

        @NotNull(message = "Category is required")
        private MaintenanceTicket.TicketCategory category;

        private MaintenanceTicket.Priority priority;
        private String photoUrl;
    }

    @Data
    public static class Response {
        private Long id;
        private String title;
        private String description;
        private String category;
        private String priority;
        private String status;
        private Long tenantId;
        private String tenantName;
        private Long propertyId;
        private String propertyName;
        private Long bedId;
        private String bedNumber;
        private Long assignedAgentId;
        private String assignedAgentName;
        private String assignedAgentEmail;
        private String photoUrl;
        private String resolutionNotes;
        private String createdAt;
        private String resolvedAt;
    }
}
