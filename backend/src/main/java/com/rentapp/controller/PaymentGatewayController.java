package com.rentapp.controller;

import com.rentapp.dto.PaymentGatewayDTO;
import com.rentapp.service.PaymentGatewayService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentGatewayController {

    private final PaymentGatewayService paymentGatewayService;

    @GetMapping("/config")
    public ResponseEntity<PaymentGatewayDTO.GatewayConfigResponse> getConfig() {
        return ResponseEntity.ok(paymentGatewayService.getGatewayConfig());
    }

    @PostMapping("/orders")
    @PreAuthorize("hasAnyRole('TENANT', 'ADMIN')")
    public ResponseEntity<PaymentGatewayDTO.CreateOrderResponse> createOrder(
            @Valid @RequestBody PaymentGatewayDTO.CreateOrderRequest request,
            Authentication auth) {
        return ResponseEntity.ok(paymentGatewayService.createOrder(request, auth.getName()));
    }

    @PostMapping("/verify")
    @PreAuthorize("hasAnyRole('TENANT', 'ADMIN')")
    public ResponseEntity<PaymentGatewayDTO.TransactionResponse> verifyPayment(
            @Valid @RequestBody PaymentGatewayDTO.VerifyPaymentRequest request,
            Authentication auth) {
        return ResponseEntity.ok(paymentGatewayService.verifyAndComplete(request, auth.getName()));
    }

    @PostMapping("/direct-upi/submit")
    @PreAuthorize("hasAnyRole('TENANT', 'ADMIN')")
    public ResponseEntity<PaymentGatewayDTO.TransactionResponse> submitDirectUpi(
            @Valid @RequestBody PaymentGatewayDTO.DirectUpiSubmitRequest request,
            Authentication auth) {
        return ResponseEntity.ok(paymentGatewayService.submitDirectUpiUtr(request, auth.getName()));
    }

    @PostMapping("/{txId}/approve-direct-upi")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<PaymentGatewayDTO.TransactionResponse> approveDirectUpi(
            @PathVariable Long txId,
            @RequestParam(defaultValue = "true") boolean approve,
            Authentication auth) {
        return ResponseEntity.ok(paymentGatewayService.approveDirectUpi(txId, approve, auth.getName()));
    }

    @GetMapping("/my-history")
    public ResponseEntity<List<PaymentGatewayDTO.TransactionResponse>> myHistory(Authentication auth) {
        return ResponseEntity.ok(paymentGatewayService.getMyHistory(auth.getName()));
    }

    @GetMapping("/landlord-history")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<List<PaymentGatewayDTO.TransactionResponse>> landlordHistory(Authentication auth) {
        return ResponseEntity.ok(paymentGatewayService.getLandlordHistory(auth.getName()));
    }

    @PostMapping("/webhook/razorpay")
    public ResponseEntity<java.util.Map<String, String>> razorpayWebhook(
            @RequestBody String payload,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature) {
        paymentGatewayService.handleRazorpayWebhook(payload, signature);
        return ResponseEntity.ok(java.util.Map.of("status", "ok"));
    }
}
