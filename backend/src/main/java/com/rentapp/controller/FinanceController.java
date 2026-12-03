package com.rentapp.controller;

import com.rentapp.dto.FinanceDTO;
import com.rentapp.service.FinanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class FinanceController {

    private final FinanceService financeService;

    @GetMapping("/api/leases/my")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<List<FinanceDTO.LeaseResponse>> myLeases(Authentication auth) {
        return ResponseEntity.ok(financeService.getTenantLeases(auth.getName()));
    }

    @GetMapping("/api/leases/landlord")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<List<FinanceDTO.LeaseResponse>> landlordLeases(Authentication auth) {
        return ResponseEntity.ok(financeService.getLandlordLeases(auth.getName()));
    }

    @GetMapping("/api/leases/all")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<FinanceDTO.LeaseResponse>> allLeases() {
        return ResponseEntity.ok(financeService.getAllLeases());
    }

    @PostMapping("/api/leases/{leaseId}/notice")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<FinanceDTO.LeaseResponse> submitNotice(
            @PathVariable Long leaseId,
            @Valid @RequestBody FinanceDTO.NoticeRequest request,
            Authentication auth) {
        return ResponseEntity.ok(financeService.submitNotice(leaseId, request, auth.getName()));
    }

    @GetMapping("/api/rent/my")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<List<FinanceDTO.RentPaymentResponse>> myPayments(Authentication auth) {
        return ResponseEntity.ok(financeService.getTenantPayments(auth.getName()));
    }

    @GetMapping("/api/rent/landlord")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<List<FinanceDTO.RentPaymentResponse>> landlordPayments(Authentication auth) {
        return ResponseEntity.ok(financeService.getLandlordPayments(auth.getName()));
    }

    @GetMapping("/api/rent/all")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<FinanceDTO.RentPaymentResponse>> allPayments() {
        return ResponseEntity.ok(financeService.getAllPayments());
    }

    @PostMapping("/api/rent/generate")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<FinanceDTO.RentPaymentResponse> generateInvoice(
            @Valid @RequestBody FinanceDTO.GenerateRentRequest request,
            Authentication auth) {
        return ResponseEntity.ok(financeService.generateRentInvoice(request, auth.getName()));
    }

    @PostMapping("/api/rent/generate-bulk")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<Map<String, Object>> generateBulkInvoices(
            @Valid @RequestBody FinanceDTO.GenerateBulkRentRequest request,
            Authentication auth) {
        return ResponseEntity.ok(financeService.generateBulkRentInvoices(request, auth.getName()));
    }

    @PatchMapping("/api/leases/{leaseId}/revise-rent")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<FinanceDTO.LeaseResponse> reviseLeaseRent(
            @PathVariable Long leaseId,
            @Valid @RequestBody FinanceDTO.ReviseLeaseRentRequest request,
            Authentication auth) {
        return ResponseEntity.ok(financeService.reviseLeaseRent(leaseId, request, auth.getName()));
    }

    @PostMapping("/api/rent/{paymentId}/pay")
    @PreAuthorize("hasAnyRole('TENANT', 'LANDLORD', 'ADMIN')")
    public ResponseEntity<FinanceDTO.RentPaymentResponse> recordPayment(
            @PathVariable Long paymentId,
            @Valid @RequestBody FinanceDTO.RecordPaymentRequest request,
            Authentication auth) {
        return ResponseEntity.ok(financeService.recordPayment(paymentId, request, auth.getName()));
    }
}
