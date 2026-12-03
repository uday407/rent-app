package com.rentapp.controller;

import com.rentapp.dto.AuthDTO;
import com.rentapp.dto.OperationsDTO;
import com.rentapp.entity.Bed;
import com.rentapp.entity.Property;
import com.rentapp.entity.User;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.*;
import com.rentapp.service.AuditAndNotificationService;
import com.rentapp.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final UserRepository userRepository;
    private final PropertyRepository propertyRepository;
    private final BedRepository bedRepository;
    private final BookingRepository bookingRepository;
    private final MaintenanceTicketRepository ticketRepository;
    private final DisputeRepository disputeRepository;
    private final AuditAndNotificationService auditService;
    private final AuthService authService;

    @GetMapping("/users")
    public ResponseEntity<List<AuthDTO.UserSummary>> getAllUsers() {
        return ResponseEntity.ok(userRepository.findAll().stream()
                .map(AuthService::toUserSummary)
                .collect(Collectors.toList()));
    }

    @GetMapping("/agents")
    public ResponseEntity<List<AuthDTO.UserSummary>> getFieldAgents() {
        return ResponseEntity.ok(userRepository.findAll().stream()
                .filter(u -> u.getRole() == User.Role.FIELD_AGENT && u.getStatus() == User.UserStatus.ACTIVE)
                .map(AuthService::toUserSummary)
                .collect(Collectors.toList()));
    }

    @PatchMapping("/users/{userId}/status")
    public ResponseEntity<AuthDTO.UserSummary> updateUserStatus(
            @PathVariable Long userId,
            @RequestParam User.UserStatus status,
            Authentication auth) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        user.setStatus(status);
        User saved = userRepository.save(user);
        auditService.logAction(auth.getName(), "ADMIN", "USER_STATUS_UPDATED", "User", userId, "Status -> " + status);
        return ResponseEntity.ok(AuthService.toUserSummary(saved));
    }

    @PatchMapping("/users/{userId}/verify-aadhaar")
    public ResponseEntity<AuthDTO.UserSummary> verifyAadhaar(
            @PathVariable Long userId,
            @RequestParam User.AadhaarStatus status,
            Authentication auth) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        user.setAadhaarStatus(status);
        User saved = userRepository.save(user);
        auditService.logAction(auth.getName(), "ADMIN", "AADHAAR_STATUS_UPDATED", "User", userId, "Aadhaar -> " + status);
        return ResponseEntity.ok(AuthService.toUserSummary(saved));
    }

    @PostMapping("/users")
    public ResponseEntity<AuthDTO.UserSummary> createUser(
            @Valid @RequestBody AuthDTO.AdminCreateUserRequest request,
            Authentication auth) {
        return ResponseEntity.ok(authService.adminCreateUser(request, auth.getName()));
    }

    @PatchMapping("/users/{userId}/email")
    public ResponseEntity<AuthDTO.UserSummary> updateUserEmail(
            @PathVariable Long userId,
            @Valid @RequestBody AuthDTO.AdminUpdateEmailRequest request,
            Authentication auth) {
        return ResponseEntity.ok(authService.adminUpdateUserEmail(userId, request.getNewEmail(), auth.getName()));
    }

    @PatchMapping("/users/{userId}/reset-password")
    public ResponseEntity<Map<String, String>> resetUserPassword(
            @PathVariable Long userId,
            @Valid @RequestBody AuthDTO.AdminResetPasswordRequest request,
            Authentication auth) {
        authService.adminResetPassword(userId, request.getNewPassword(), auth.getName());
        return ResponseEntity.ok(Map.of("message", "Temporary password updated and user notified."));
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<List<OperationsDTO.AuditLogResponse>> getAuditLogs() {
        return ResponseEntity.ok(auditService.getRecentAuditLogs());
    }

    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> dashboard() {
        List<User> allUsers = userRepository.findAll();
        long totalUsers = allUsers.size();
        long tenants = allUsers.stream().filter(u -> u.getRole() == User.Role.TENANT).count();
        long landlords = allUsers.stream().filter(u -> u.getRole() == User.Role.LANDLORD).count();
        long agents = allUsers.stream().filter(u -> u.getRole() == User.Role.FIELD_AGENT).count();

        long totalProperties = propertyRepository.count();
        long pendingApprovals = propertyRepository.findByStatusIn(
                List.of(Property.PropertyStatus.PENDING_VERIFICATION, Property.PropertyStatus.VERIFIED)).size();
        long totalBeds = bedRepository.count();
        long availableBeds = bedRepository.findByStatus(Bed.BedStatus.AVAILABLE).size();
        long activeBookings = bookingRepository.count();
        long openTickets = ticketRepository.findAll().stream()
                .filter(t -> t.getStatus() != com.rentapp.entity.MaintenanceTicket.TicketStatus.CLOSED).count();
        long openDisputes = disputeRepository.findAll().stream()
                .filter(d -> d.getStatus() == com.rentapp.entity.Dispute.DisputeStatus.OPEN).count();

        return ResponseEntity.ok(Map.ofEntries(
                Map.entry("totalUsers", totalUsers),
                Map.entry("tenants", tenants),
                Map.entry("landlords", landlords),
                Map.entry("fieldAgents", agents),
                Map.entry("totalProperties", totalProperties),
                Map.entry("pendingApprovals", pendingApprovals),
                Map.entry("totalBeds", totalBeds),
                Map.entry("availableBeds", availableBeds),
                Map.entry("totalBookings", activeBookings),
                Map.entry("openTickets", openTickets),
                Map.entry("openDisputes", openDisputes)
        ));
    }
}
