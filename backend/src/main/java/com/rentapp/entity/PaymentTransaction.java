package com.rentapp.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "payment_transactions")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String orderId;

    private String gatewayOrderId;
    private String gatewayPaymentId;
    private String gatewaySignature;

    @Column(nullable = false)
    private String gatewayMode; // SIMULATED_GATEWAY or RAZORPAY

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Purpose purpose;

    @Column(nullable = false)
    private Long referenceId; // rentPaymentId or bookingId

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "payer_id", nullable = false)
    private User payer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "payee_id", nullable = false)
    private User payee;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Builder.Default
    private String currency = "INR";

    private String paymentMethod; // UPI, CARD, NETBANKING, RAZORPAY
    private String payerDetail; // UPI ID or Card last 4 or Bank name

    @Enumerated(EnumType.STRING)
    @Column(length = 32)
    @Builder.Default
    private TxStatus status = TxStatus.CREATED;

    private String receiptNumber;
    private String description;
    private LocalDateTime paidAt;

    @CreationTimestamp
    private LocalDateTime createdAt;

    public enum Purpose {
        RENT_PAYMENT, BOOKING_DEPOSIT
    }

    public enum TxStatus {
        CREATED, PENDING_VERIFICATION, SUCCESS, FAILED
    }
}
