package com.rentapp.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

public class SupportDTO {

    @Data
    public static class SendRequest {
        @NotBlank(message = "Message cannot be empty")
        @Size(max = 2000, message = "Message too long")
        private String message;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MessageResponse {
        private Long id;
        private Long userId;
        private Long senderId;
        private String senderName;
        private String senderRole;
        private boolean fromAdmin;
        private String message;
        private String createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ThreadSummary {
        private Long userId;
        private String userName;
        private String userEmail;
        private String userRole;
        private String lastMessage;
        private String lastSenderName;
        private String lastAt;
        private long unreadCount;
    }
}
