package com.rentapp.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

public class FinanceDTO {

    @Data
    public static class LeaseResponse {
        private Long id;
        private Long bookingId;
        private Long tenantId;
        private String tenantName;
        private String tenantEmail;
        private Long landlordId;
        private String landlordName;
        private Long bedId;
        private String bedNumber;
        private String roomNumber;
        private Long propertyId;
        private String propertyName;
        private BigDecimal monthlyRent;
        private BigDecimal depositAmount;
        private String startDate;
        private String endDate;
        private Integer noticePeriodDays;
        private String status;
        private String noticeSubmittedDate;
        private String expectedMoveOutDate;
        private List<RentPaymentResponse> payments;
    }

    @Data
    public static class NoticeRequest {
        @NotBlank(message = "Expected move-out date (YYYY-MM-DD) is required")
        private String expectedMoveOutDate;
    }

    @Data
    public static class RecordPaymentRequest {
        @NotNull
        @DecimalMin("1.0")
        private BigDecimal amountPaid;
        private String paymentMethod;
        private String transactionId;
        private String notes;
    }

    @Data
    public static class GenerateRentRequest {
        @NotNull
        private Long leaseId;
        @NotBlank
        private String billingMonth;
        @NotBlank
        private String dueDate;
    }

    @Data
    public static class GenerateBulkRentRequest {
        @NotBlank(message = "Billing month is required")
        private String billingMonth;
        @NotBlank(message = "Due date (YYYY-MM-DD) is required")
        private String dueDate;
    }

    @Data
    public static class ReviseLeaseRentRequest {
        @NotNull(message = "Monthly rent is required")
        @DecimalMin("500.0")
        private BigDecimal monthlyRent;
        @DecimalMin("0.0")
        private BigDecimal depositAmount;
    }

    @Data
    public static class RentPaymentResponse {
        private Long id;
        private Long leaseId;
        private Long tenantId;
        private String tenantName;
        private String propertyName;
        private String bedNumber;
        private String billingMonth;
        private BigDecimal amountDue;
        private BigDecimal amountPaid;
        private BigDecimal pendingAmount;
        private String dueDate;
        private String paidDate;
        private String status;
        private String paymentMethod;
        private String transactionId;
        private String notes;
        private long overdueDays;
        private long leaseUnpaidCount;
    }
}
