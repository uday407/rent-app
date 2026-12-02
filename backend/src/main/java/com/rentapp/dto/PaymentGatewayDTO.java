package com.rentapp.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

public class PaymentGatewayDTO {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GatewayConfigResponse {
        private String mode;
        private boolean razorpayEnabled;
        private String razorpayKeyId;
        private String currency;
    }

    @Data
    public static class CreateOrderRequest {
        @NotBlank
        private String purpose; // RENT_PAYMENT or BOOKING_DEPOSIT

        @NotNull
        private Long referenceId;

        @DecimalMin("1.0")
        private BigDecimal amount;

        private String preferredGateway; // AUTO, SIMULATED_GATEWAY, RAZORPAY
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CreateOrderResponse {
        private String orderId;
        private String gatewayOrderId;
        private String gatewayMode;
        private String razorpayKeyId;
        private BigDecimal amount;
        private long amountInPaise;
        private String currency;
        private String purpose;
        private Long referenceId;
        private String description;
        private String payeeName;
        private String payeeUpiId;
        private String upiIntentUrl;
        private String payerName;
        private String payerEmail;
        private String payerPhone;
    }

    @Data
    public static class VerifyPaymentRequest {
        @NotBlank
        private String orderId;
        private String gatewayPaymentId;
        private String gatewaySignature;
        private String paymentMethod; // UPI, CARD, NETBANKING, RAZORPAY
        private String payerDetail; // UPI ID / Card last 4 / Bank name
        private String otp; // Used in simulated card/netbanking step
    }

    @Data
    public static class DirectUpiSubmitRequest {
        @NotBlank
        private String orderId;
        @NotBlank(message = "12-digit UPI UTR / Reference number is required")
        private String utrNumber;
        private String payerUpiId;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TransactionResponse {
        private Long id;
        private String orderId;
        private String gatewayOrderId;
        private String gatewayPaymentId;
        private String gatewayMode;
        private String purpose;
        private Long referenceId;
        private String payerName;
        private String payerEmail;
        private String payeeName;
        private String payeeUpiId;
        private BigDecimal amount;
        private String currency;
        private String paymentMethod;
        private String payerDetail;
        private String status;
        private String receiptNumber;
        private String description;
        private String paidAt;
        private String createdAt;
    }
}
