package com.rentapp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rentapp.dto.PaymentGatewayDTO;
import com.rentapp.entity.*;
import com.rentapp.exception.BadRequestException;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentGatewayService {

    private final PaymentTransactionRepository txRepository;
    private final RentPaymentRepository rentPaymentRepository;
    private final BookingRepository bookingRepository;
    private final BedRepository bedRepository;
    private final UserRepository userRepository;
    private final AuditAndNotificationService auditService;
    private final ObjectMapper objectMapper;
    private final PropertySearchCache propertySearchCache;
    private final EmailOtpService emailOtpService;

    @Value("${app.payment.mode:HYBRID}")
    private String paymentMode;

    @Value("${app.payment.razorpay.key-id:}")
    private String razorpayKeyId;

    @Value("${app.payment.razorpay.key-secret:}")
    private String razorpayKeySecret;

    @Value("${app.payment.razorpay.webhook-secret:}")
    private String razorpayWebhookSecret;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    public PaymentGatewayDTO.GatewayConfigResponse getGatewayConfig() {
        boolean rzpReady = isRazorpayConfigured();
        return PaymentGatewayDTO.GatewayConfigResponse.builder()
                .mode(paymentMode)
                .razorpayEnabled(rzpReady)
                .razorpayKeyId(rzpReady ? razorpayKeyId : "")
                .currency("INR")
                .build();
    }

    @Transactional
    public PaymentGatewayDTO.CreateOrderResponse createOrder(PaymentGatewayDTO.CreateOrderRequest req, String userEmail) {
        User payer = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        PaymentTransaction.Purpose purpose;
        try {
            purpose = PaymentTransaction.Purpose.valueOf(req.getPurpose().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Invalid payment purpose: " + req.getPurpose());
        }

        User payee;
        BigDecimal amount;
        String description;

        if (purpose == PaymentTransaction.Purpose.RENT_PAYMENT) {
            RentPayment rp = rentPaymentRepository.findById(req.getReferenceId())
                    .orElseThrow(() -> new ResourceNotFoundException("Rent invoice not found"));
            if (!rp.getTenant().getEmail().equals(userEmail) && payer.getRole() != User.Role.ADMIN) {
                throw new BadRequestException("Not authorized to pay this rent invoice");
            }
            if (rp.getStatus() == RentPayment.PaymentStatus.PAID) {
                throw new BadRequestException("This rent invoice is already fully paid");
            }
            BigDecimal alreadyPaid = rp.getAmountPaid() != null ? rp.getAmountPaid() : BigDecimal.ZERO;
            BigDecimal pending = rp.getAmountDue().subtract(alreadyPaid);
            amount = req.getAmount() != null ? req.getAmount() : pending;
            if (amount.compareTo(BigDecimal.ONE) < 0 || amount.compareTo(pending) > 0) {
                throw new BadRequestException("Amount must be between ₹1 and pending ₹" + pending);
            }
            payee = rp.getLease().getLandlord();
            description = "Rent for " + rp.getBillingMonth() + " — " + rp.getLease().getBed().getRoom().getProperty().getName();
        } else {
            Booking booking = bookingRepository.findById(req.getReferenceId())
                    .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
            if (!booking.getTenant().getEmail().equals(userEmail) && payer.getRole() != User.Role.ADMIN) {
                throw new BadRequestException("Not authorized to pay deposit for this booking");
            }
            if (Boolean.TRUE.equals(booking.getDepositPaid())) {
                throw new BadRequestException("Deposit is already paid for this booking");
            }
            if (booking.getStatus() == Booking.BookingStatus.CANCELLED || booking.getStatus() == Booking.BookingStatus.EXPIRED) {
                throw new BadRequestException("Cannot pay deposit for " + booking.getStatus() + " booking");
            }
            BigDecimal defaultDeposit = booking.getBed().getDepositAmount() != null
                    ? booking.getBed().getDepositAmount()
                    : booking.getBed().getMonthlyRent();
            amount = req.getAmount() != null ? req.getAmount() : defaultDeposit;
            payee = booking.getBed().getRoom().getProperty().getLandlord();
            description = "Security Deposit — " + booking.getBed().getRoom().getProperty().getName()
                    + " (Bed " + booking.getBed().getBedNumber() + ")";
        }

        String orderId = "ORD-" + UUID.randomUUID().toString().substring(0, 10).toUpperCase();
        long amountPaise = amount.multiply(BigDecimal.valueOf(100)).longValue();

        boolean wantsDirectUpi = "DIRECT_UPI".equalsIgnoreCase(req.getPreferredGateway());
        if ("RAZORPAY".equalsIgnoreCase(paymentMode) && !isRazorpayConfigured() && !wantsDirectUpi) {
            throw new BadRequestException("Live Razorpay gateway is not configured. Configure Razorpay keys or choose Direct UPI.");
        }

        boolean useRazorpay = !wantsDirectUpi
                && isRazorpayConfigured()
                && !"SIMULATED_GATEWAY".equalsIgnoreCase(req.getPreferredGateway())
                && !"SIMULATED".equalsIgnoreCase(paymentMode);

        String gatewayMode = wantsDirectUpi ? "DIRECT_UPI" : "SIMULATED_GATEWAY";
        String gatewayOrderId = (wantsDirectUpi ? "upi_" : "order_sim_") + UUID.randomUUID().toString().substring(0, 12);

        if (useRazorpay) {
            String rzpOrderId = createRazorpayOrder(orderId, amountPaise);
            if (rzpOrderId != null) {
                gatewayMode = "RAZORPAY";
                gatewayOrderId = rzpOrderId;
            } else if ("RAZORPAY".equalsIgnoreCase(paymentMode)) {
                throw new BadRequestException("Razorpay order creation failed. Check Razorpay API keys.");
            }
        }

        PaymentTransaction tx = PaymentTransaction.builder()
                .orderId(orderId)
                .gatewayOrderId(gatewayOrderId)
                .gatewayMode(gatewayMode)
                .purpose(purpose)
                .referenceId(req.getReferenceId())
                .payer(payer)
                .payee(payee)
                .amount(amount)
                .currency("INR")
                .status(PaymentTransaction.TxStatus.CREATED)
                .description(description)
                .build();

        txRepository.save(tx);

        String payeeDisplayName = resolveDisplayName(payee);
        String upiIntentUrl = null;
        if (payee.getUpiId() != null && !payee.getUpiId().isBlank()) {
            String encodedPn = java.net.URLEncoder.encode(payeeDisplayName, StandardCharsets.UTF_8);
            String encodedTn = java.net.URLEncoder.encode("RentApp " + orderId, StandardCharsets.UTF_8);
            upiIntentUrl = "upi://pay?pa=" + payee.getUpiId().trim()
                    + "&pn=" + encodedPn
                    + "&am=" + amount.stripTrailingZeros().toPlainString()
                    + "&cu=INR&tn=" + encodedTn;
        }

        return PaymentGatewayDTO.CreateOrderResponse.builder()
                .orderId(orderId)
                .gatewayOrderId(gatewayOrderId)
                .gatewayMode(gatewayMode)
                .razorpayKeyId("RAZORPAY".equals(gatewayMode) ? razorpayKeyId : "")
                .amount(amount)
                .amountInPaise(amountPaise)
                .currency("INR")
                .purpose(purpose.name())
                .referenceId(req.getReferenceId())
                .description(description)
                .payeeName(payeeDisplayName)
                .payeeUpiId(payee.getUpiId())
                .upiIntentUrl(upiIntentUrl)
                .payerName(payer.getFullName())
                .payerEmail(payer.getEmail())
                .payerPhone(payer.getPhone())
                .build();
    }

    @Transactional
    public PaymentGatewayDTO.TransactionResponse submitDirectUpiUtr(PaymentGatewayDTO.DirectUpiSubmitRequest req, String userEmail) {
        PaymentTransaction tx = txRepository.findByOrderId(req.getOrderId())
                .orElseThrow(() -> new ResourceNotFoundException("Payment order not found: " + req.getOrderId()));
        if (!tx.getPayer().getEmail().equals(userEmail)) {
            throw new BadRequestException("Not authorized to submit UTR for this order");
        }
        if (tx.getStatus() == PaymentTransaction.TxStatus.SUCCESS) {
            return toResponse(tx);
        }
        String utr = req.getUtrNumber().trim();
        if (utr.length() < 6) {
            throw new BadRequestException("Enter a valid UPI UTR / Reference number (at least 6 characters)");
        }
        tx.setGatewayMode("DIRECT_UPI");
        tx.setPaymentMethod("DIRECT_UPI");
        tx.setGatewayPaymentId(utr);
        tx.setPayerDetail(req.getPayerUpiId() != null && !req.getPayerUpiId().isBlank() ? req.getPayerUpiId().trim() : "Direct UPI App");
        tx.setStatus(PaymentTransaction.TxStatus.PENDING_VERIFICATION);
        tx.setReceiptNumber("UTR-" + tx.getId());
        PaymentTransaction saved = txRepository.save(tx);

        // Protect the tenant's bed hold for 24h while waiting for Landlord UPI verification
        if (tx.getPurpose() == PaymentTransaction.Purpose.BOOKING_DEPOSIT) {
            bookingRepository.findById(tx.getReferenceId()).ifPresent(booking -> {
                if (booking.getStatus() == Booking.BookingStatus.HOLD) {
                    LocalDateTime extendedExpiry = LocalDateTime.now().plusHours(24);
                    booking.setHoldExpiresAt(extendedExpiry);
                    bookingRepository.save(booking);
                    Bed bed = booking.getBed();
                    if (bed != null && bed.getStatus() != Bed.BedStatus.OCCUPIED) {
                        bed.setStatus(Bed.BedStatus.RESERVED);
                        bed.setHoldExpiresAt(extendedExpiry);
                        bedRepository.save(bed);
                        propertySearchCache.evictAllAfterCommit();
                    }
                }
            });
        }

        auditService.notify(tx.getPayee(),
                "Verify Direct UPI Payment (₹" + tx.getAmount() + ")",
                tx.getPayer().getFullName() + " sent ₹" + tx.getAmount() + " via UPI (UTR: " + utr
                        + "). Check your PhonePe/GPay app and approve in Rent Records.",
                Notification.NotificationType.RENT_DUE);
        auditService.logAction(userEmail, "TENANT",
                "DIRECT_UPI_SUBMITTED", "PaymentTransaction", saved.getId(),
                "Amount ₹" + tx.getAmount() + " | UTR: " + utr);

        String payeeLabel = resolveDisplayName(tx.getPayee());
        String amtStr = tx.getAmount().stripTrailingZeros().toPlainString();
        emailOtpService.sendPaymentReceiptEmail(
                tx.getPayer().getEmail(),
                tx.getPayer().getFullName(),
                saved.getReceiptNumber(),
                saved.getOrderId(),
                amtStr,
                payeeLabel,
                saved.getDescription(),
                "DIRECT_UPI (" + saved.getPayerDetail() + ")",
                utr,
                "PENDING_VERIFICATION (Hold Extended 24h)",
                LocalDateTime.now().withNano(0).toString().replace('T', ' ')
        );
        emailOtpService.sendLandlordPaymentEmail(
                tx.getPayee().getEmail(),
                payeeLabel,
                tx.getPayer().getFullName(),
                saved.getReceiptNumber(),
                amtStr,
                saved.getDescription(),
                "DIRECT_UPI",
                utr,
                true
        );

        return toResponse(saved);
    }

    @Transactional
    public PaymentGatewayDTO.TransactionResponse approveDirectUpi(Long txId, boolean approve, String actorEmail) {
        PaymentTransaction tx = txRepository.findById(txId)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found"));
        User actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (actor.getRole() != User.Role.ADMIN && !tx.getPayee().getEmail().equals(actorEmail)) {
            throw new BadRequestException("Only the receiving Landlord or Admin can verify this UPI payment");
        }
        if (tx.getStatus() != PaymentTransaction.TxStatus.PENDING_VERIFICATION) {
            throw new BadRequestException("Transaction is not pending verification");
        }

        if (approve) {
            tx.setStatus(PaymentTransaction.TxStatus.SUCCESS);
            tx.setReceiptNumber("RCPT-" + LocalDate.now().toString().replace("-", "") + "-" + tx.getId());
            tx.setPaidAt(LocalDateTime.now());
            PaymentTransaction saved = txRepository.save(tx);
            applyPaymentToTarget(saved);
            return toResponse(saved);
        } else {
            tx.setStatus(PaymentTransaction.TxStatus.FAILED);
            PaymentTransaction saved = txRepository.save(tx);
            auditService.notify(tx.getPayer(),
                    "Direct UPI Verification Rejected",
                    "Landlord could not verify UTR " + tx.getGatewayPaymentId() + " for ₹" + tx.getAmount() + ".",
                    Notification.NotificationType.RENT_DUE);
            String payeeLabel = resolveDisplayName(tx.getPayee());
            emailOtpService.sendPaymentReceiptEmail(
                    tx.getPayer().getEmail(),
                    tx.getPayer().getFullName(),
                    saved.getReceiptNumber(),
                    saved.getOrderId(),
                    tx.getAmount().stripTrailingZeros().toPlainString(),
                    payeeLabel,
                    saved.getDescription(),
                    "DIRECT_UPI",
                    tx.getGatewayPaymentId(),
                    "REJECTED (Verify UTR & Retry)",
                    LocalDateTime.now().withNano(0).toString().replace('T', ' ')
            );
            return toResponse(saved);
        }
    }

    @Transactional
    public PaymentGatewayDTO.TransactionResponse verifyAndComplete(PaymentGatewayDTO.VerifyPaymentRequest req, String userEmail) {
        PaymentTransaction tx = txRepository.findByOrderId(req.getOrderId())
                .orElseThrow(() -> new ResourceNotFoundException("Payment order not found: " + req.getOrderId()));

        if (!tx.getPayer().getEmail().equals(userEmail)) {
            throw new BadRequestException("Not authorized to complete this payment order");
        }
        if (tx.getStatus() == PaymentTransaction.TxStatus.SUCCESS) {
            return toResponse(tx);
        }

        if ("RAZORPAY".equals(tx.getGatewayMode())) {
            if (req.getGatewayPaymentId() == null || req.getGatewaySignature() == null) {
                throw new BadRequestException("Missing Razorpay payment ID or signature");
            }
            boolean valid = verifyRazorpaySignature(tx.getGatewayOrderId(), req.getGatewayPaymentId(), req.getGatewaySignature());
            if (!valid) {
                tx.setStatus(PaymentTransaction.TxStatus.FAILED);
                txRepository.save(tx);
                throw new BadRequestException("Payment signature verification failed!");
            }
            tx.setGatewayPaymentId(req.getGatewayPaymentId());
            tx.setGatewaySignature(req.getGatewaySignature());
            tx.setPaymentMethod(req.getPaymentMethod() != null ? req.getPaymentMethod() : "RAZORPAY");
        } else {
            // Simulated gateway verification
            String method = req.getPaymentMethod() != null ? req.getPaymentMethod().toUpperCase() : "UPI";
            if (("CARD".equals(method) || "NETBANKING".equals(method))
                    && req.getOtp() != null && !req.getOtp().isBlank() && !"1234".equals(req.getOtp().trim())) {
                throw new BadRequestException("Invalid OTP. Use demo OTP 1234 to authorize payment.");
            }
            tx.setGatewayPaymentId("pay_sim_" + UUID.randomUUID().toString().substring(0, 10));
            tx.setGatewaySignature("sig_sim_verified");
            tx.setPaymentMethod(method);
        }

        tx.setPayerDetail(req.getPayerDetail());
        tx.setStatus(PaymentTransaction.TxStatus.SUCCESS);
        tx.setReceiptNumber("RCPT-" + LocalDate.now().toString().replace("-", "") + "-" + tx.getId());
        tx.setPaidAt(LocalDateTime.now());

        PaymentTransaction savedTx = txRepository.save(tx);
        applyPaymentToTarget(savedTx);
        return toResponse(savedTx);
    }

    private void applyPaymentToTarget(PaymentTransaction tx) {
        if (tx.getPurpose() == PaymentTransaction.Purpose.RENT_PAYMENT) {
            RentPayment rp = rentPaymentRepository.findById(tx.getReferenceId())
                    .orElseThrow(() -> new ResourceNotFoundException("Rent invoice not found"));
            BigDecimal currentPaid = rp.getAmountPaid() != null ? rp.getAmountPaid() : BigDecimal.ZERO;
            BigDecimal newPaid = currentPaid.add(tx.getAmount());
            if (newPaid.compareTo(rp.getAmountDue()) > 0) {
                newPaid = rp.getAmountDue();
            }
            rp.setAmountPaid(newPaid);
            rp.setPaidDate(LocalDate.now());
            rp.setPaymentMethod(tx.getPaymentMethod() + " (" + tx.getGatewayMode() + ")");
            rp.setTransactionId(tx.getGatewayPaymentId());
            rp.setNotes("Receipt: " + tx.getReceiptNumber() + (tx.getPayerDetail() != null ? " • " + tx.getPayerDetail() : ""));
            rp.setStatus(newPaid.compareTo(rp.getAmountDue()) >= 0
                    ? RentPayment.PaymentStatus.PAID : RentPayment.PaymentStatus.PARTIAL);
            rentPaymentRepository.save(rp);

            auditService.notify(tx.getPayee(),
                    "Rent Payment Received (₹" + tx.getAmount() + ")",
                    tx.getPayer().getFullName() + " paid ₹" + tx.getAmount() + " via " + tx.getPaymentMethod()
                            + " • Receipt " + tx.getReceiptNumber(),
                    Notification.NotificationType.RENT_DUE);
            auditService.logAction(tx.getPayer().getEmail(), "TENANT",
                    "GATEWAY_RENT_PAID", "RentPayment", rp.getId(),
                    "Paid ₹" + tx.getAmount() + " via " + tx.getGatewayMode() + " (" + tx.getReceiptNumber() + ")");
        } else {
            Booking booking = bookingRepository.findById(tx.getReferenceId())
                    .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
            booking.setDepositPaid(true);
            booking.setDepositTransactionId(tx.getGatewayPaymentId());
            if (booking.getStatus() == Booking.BookingStatus.HOLD || booking.getStatus() == Booking.BookingStatus.EXPIRED) {
                booking.setStatus(Booking.BookingStatus.CONFIRMED);
                booking.setConfirmedAt(LocalDateTime.now());
                Bed bed = booking.getBed();
                if (bed != null && bed.getStatus() == Bed.BedStatus.AVAILABLE) {
                    bed.setStatus(Bed.BedStatus.RESERVED);
                    bed.setHoldExpiresAt(null);
                    bedRepository.save(bed);
                    propertySearchCache.evictAllAfterCommit();
                }
            }
            bookingRepository.save(booking);

            auditService.notify(tx.getPayee(),
                    "Deposit Paid & Booking Confirmed",
                    tx.getPayer().getFullName() + " paid ₹" + tx.getAmount() + " security deposit ("
                            + tx.getReceiptNumber() + ") for Bed " + booking.getBed().getBedNumber(),
                    Notification.NotificationType.BOOKING);
            auditService.notify(tx.getPayer(),
                    "Deposit Payment Successful",
                    "Paid ₹" + tx.getAmount() + " deposit • Receipt " + tx.getReceiptNumber(),
                    Notification.NotificationType.BOOKING);
            auditService.logAction(tx.getPayer().getEmail(), "TENANT",
                    "GATEWAY_DEPOSIT_PAID", "Booking", booking.getId(),
                    "Deposit ₹" + tx.getAmount() + " via " + tx.getGatewayMode() + " (" + tx.getReceiptNumber() + ")");
        }

        String payeeLabel = resolveDisplayName(tx.getPayee());
        String amtStr = tx.getAmount().stripTrailingZeros().toPlainString();
        String methodLabel = (tx.getPaymentMethod() != null ? tx.getPaymentMethod() : tx.getGatewayMode())
                + (tx.getPayerDetail() != null && !tx.getPayerDetail().isBlank() ? " • " + tx.getPayerDetail() : "");
        String paidTime = tx.getPaidAt() != null
                ? tx.getPaidAt().withNano(0).toString().replace('T', ' ')
                : LocalDateTime.now().withNano(0).toString().replace('T', ' ');

        emailOtpService.sendPaymentReceiptEmail(
                tx.getPayer().getEmail(),
                tx.getPayer().getFullName(),
                tx.getReceiptNumber(),
                tx.getOrderId(),
                amtStr,
                payeeLabel,
                tx.getDescription(),
                methodLabel,
                tx.getGatewayPaymentId(),
                "PAID / VERIFIED",
                paidTime
        );
        emailOtpService.sendLandlordPaymentEmail(
                tx.getPayee().getEmail(),
                payeeLabel,
                tx.getPayer().getFullName(),
                tx.getReceiptNumber(),
                amtStr,
                tx.getDescription(),
                methodLabel,
                tx.getGatewayPaymentId(),
                false
        );
    }

    @Transactional(readOnly = true)
    public List<PaymentGatewayDTO.TransactionResponse> getMyHistory(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return txRepository.findByPayerOrderByCreatedAtDesc(user).stream()
                .map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<PaymentGatewayDTO.TransactionResponse> getLandlordHistory(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return txRepository.findByPayeeOrderByCreatedAtDesc(user).stream()
                .map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional
    public void handleRazorpayWebhook(String rawPayload, String signatureHeader) {
        if (razorpayWebhookSecret == null || razorpayWebhookSecret.isBlank()) {
            throw new BadRequestException("Razorpay webhook secret is not configured");
        }
        if (signatureHeader == null || !verifyHmacSha256(rawPayload, razorpayWebhookSecret, signatureHeader)) {
            throw new BadRequestException("Invalid Razorpay webhook signature");
        }
        try {
            JsonNode root = objectMapper.readTree(rawPayload);
            String event = root.path("event").asText("");
            if ("payment.captured".equals(event) || "order.paid".equals(event)) {
                JsonNode paymentEntity = root.path("payload").path("payment").path("entity");
                String gatewayOrderId = paymentEntity.path("order_id").asText(null);
                String gatewayPaymentId = paymentEntity.path("id").asText(null);
                String method = paymentEntity.path("method").asText("RAZORPAY").toUpperCase();
                if (gatewayOrderId != null) {
                    txRepository.findByGatewayOrderId(gatewayOrderId).ifPresent(tx -> {
                        if (tx.getStatus() != PaymentTransaction.TxStatus.SUCCESS) {
                            tx.setGatewayPaymentId(gatewayPaymentId);
                            tx.setPaymentMethod(method);
                            tx.setPayerDetail("Razorpay Webhook");
                            tx.setStatus(PaymentTransaction.TxStatus.SUCCESS);
                            tx.setReceiptNumber("RCPT-" + LocalDate.now().toString().replace("-", "") + "-" + tx.getId());
                            tx.setPaidAt(LocalDateTime.now());
                            PaymentTransaction saved = txRepository.save(tx);
                            applyPaymentToTarget(saved);
                        }
                    });
                }
            }
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to process Razorpay webhook", e);
            throw new BadRequestException("Malformed webhook payload");
        }
    }

    private boolean isRazorpayConfigured() {
        return razorpayKeyId != null && !razorpayKeyId.isBlank()
                && razorpayKeySecret != null && !razorpayKeySecret.isBlank();
    }

    private String createRazorpayOrder(String receipt, long amountPaise) {
        try {
            String auth = Base64.getEncoder().encodeToString((razorpayKeyId + ":" + razorpayKeySecret).getBytes(StandardCharsets.UTF_8));
            String payload = objectMapper.writeValueAsString(java.util.Map.of(
                    "amount", amountPaise,
                    "currency", "INR",
                    "receipt", receipt
            ));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.razorpay.com/v1/orders"))
                    .header("Authorization", "Basic " + auth)
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(10))
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                JsonNode node = objectMapper.readTree(response.body());
                return node.get("id").asText();
            }
            log.warn("Razorpay order creation returned HTTP {}: {}", response.statusCode(), response.body());
        } catch (Exception e) {
            log.warn("Razorpay order creation error (falling back if hybrid): {}", e.getMessage());
        }
        return null;
    }

    private boolean verifyRazorpaySignature(String rzpOrderId, String rzpPaymentId, String signature) {
        return verifyHmacSha256(rzpOrderId + "|" + rzpPaymentId, razorpayKeySecret, signature);
    }

    private boolean verifyHmacSha256(String data, String secret, String signature) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] hash = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : hash) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString().equalsIgnoreCase(signature);
        } catch (Exception e) {
            log.error("Signature verification error", e);
            return false;
        }
    }

    private PaymentGatewayDTO.TransactionResponse toResponse(PaymentTransaction tx) {
        return PaymentGatewayDTO.TransactionResponse.builder()
                .id(tx.getId())
                .orderId(tx.getOrderId())
                .gatewayOrderId(tx.getGatewayOrderId())
                .gatewayPaymentId(tx.getGatewayPaymentId())
                .gatewayMode(tx.getGatewayMode())
                .purpose(tx.getPurpose().name())
                .referenceId(tx.getReferenceId())
                .payerName(tx.getPayer().getFullName())
                .payerEmail(tx.getPayer().getEmail())
                .payeeName(resolveDisplayName(tx.getPayee()))
                .payeeUpiId(tx.getPayee().getUpiId())
                .amount(tx.getAmount())
                .currency(tx.getCurrency())
                .paymentMethod(tx.getPaymentMethod())
                .payerDetail(tx.getPayerDetail())
                .status(tx.getStatus().name())
                .receiptNumber(tx.getReceiptNumber())
                .description(tx.getDescription())
                .paidAt(tx.getPaidAt() != null ? tx.getPaidAt().toString() : null)
                .createdAt(tx.getCreatedAt() != null ? tx.getCreatedAt().toString() : null)
                .build();
    }

    private static String resolveDisplayName(User user) {
        if (user == null) {
            return "Property Owner";
        }
        if (user.getBusinessName() != null && !user.getBusinessName().isBlank()) {
            return user.getBusinessName().trim();
        }
        return user.getFullName() != null && !user.getFullName().isBlank() ? user.getFullName().trim() : user.getEmail();
    }
}
