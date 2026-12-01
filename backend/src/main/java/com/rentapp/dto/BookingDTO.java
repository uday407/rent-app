package com.rentapp.dto;

import lombok.Data;
import java.math.BigDecimal;

public class BookingDTO {

    @Data
    public static class Response {
        private Long id;
        private String status;
        private String holdExpiresAt;
        private String confirmedAt;
        private String moveInDate;
        private String moveOutDate;
        private String notes;
        private String createdAt;

        private Long tenantId;
        private String tenantName;
        private String tenantEmail;

        private Long bedId;
        private String bedNumber;
        private BigDecimal monthlyRent;
        private BigDecimal depositAmount;
        private Boolean depositPaid;
        private String depositTransactionId;
        private String bedStatus;

        private Long roomId;
        private String roomNumber;

        private Long propertyId;
        private String propertyName;
        private String propertyArea;
        private String propertyCity;
    }
}
