package com.rentapp.controller;

import com.rentapp.dto.OperationsDTO;
import com.rentapp.entity.PropertyVisit;
import com.rentapp.service.AuditAndNotificationService;
import com.rentapp.service.OperationsService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class OperationsController {

    private final OperationsService operationsService;
    private final AuditAndNotificationService auditAndNotificationService;

    @Value("${app.upload.dir:./uploads}")
    private String uploadDir;

    // ─── VISITS ───────────────────────────────────────────────
    @PostMapping("/api/visits/request")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<OperationsDTO.VisitResponse> requestVisit(
            @Valid @RequestBody OperationsDTO.VisitRequest req,
            Authentication auth) {
        return ResponseEntity.ok(operationsService.requestVisit(req, auth.getName()));
    }

    @GetMapping("/api/visits/my")
    public ResponseEntity<List<OperationsDTO.VisitResponse>> myVisits(Authentication auth) {
        return ResponseEntity.ok(operationsService.getMyVisits(auth.getName()));
    }

    @PatchMapping("/api/visits/{visitId}/status")
    public ResponseEntity<OperationsDTO.VisitResponse> updateVisitStatus(
            @PathVariable Long visitId,
            @RequestParam PropertyVisit.VisitStatus status,
            Authentication auth) {
        return ResponseEntity.ok(operationsService.updateVisitStatus(visitId, status, auth.getName()));
    }

    // ─── MEDIA UPLOAD & AUDIT PHOTOS ──────────────────────────
    @PostMapping("/api/media/upload")
    public ResponseEntity<Map<String, String>> uploadFile(@RequestParam("file") MultipartFile file) throws IOException {
        String url = operationsService.storeUploadedFile(file);
        return ResponseEntity.ok(Map.of("url", url));
    }

    @GetMapping("/api/media/files/{filename:.+}")
    public ResponseEntity<Resource> serveFile(@PathVariable String filename) throws IOException {
        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
        Path file = dir.resolve(filename).normalize();
        if (!file.startsWith(dir) || !Files.exists(file)) {
            return ResponseEntity.notFound().build();
        }
        Resource resource = new UrlResource(file.toUri());
        String contentType = Files.probeContentType(file);
        return ResponseEntity.ok()
                .header("X-Content-Type-Options", "nosniff")
                .contentType(contentType != null ? MediaType.parseMediaType(contentType) : MediaType.APPLICATION_OCTET_STREAM)
                .body(resource);
    }

    @PostMapping("/api/audit/media")
    public ResponseEntity<OperationsDTO.MediaResponse> addAuditMedia(
            @Valid @RequestBody OperationsDTO.MediaCreateRequest req,
            Authentication auth) {
        return ResponseEntity.ok(operationsService.addAuditMedia(req, auth.getName()));
    }

    @GetMapping("/api/audit/media/booking/{bookingId}")
    public ResponseEntity<List<OperationsDTO.MediaResponse>> bookingMedia(
            @PathVariable Long bookingId,
            Authentication auth) {
        return ResponseEntity.ok(operationsService.getBookingMedia(bookingId, auth.getName()));
    }

    @GetMapping("/api/audit/media/property/{propertyId}")
    public ResponseEntity<List<OperationsDTO.MediaResponse>> propertyMedia(@PathVariable Long propertyId) {
        return ResponseEntity.ok(operationsService.getPropertyMedia(propertyId));
    }

    // ─── DISPUTES ─────────────────────────────────────────────
    @PostMapping("/api/disputes/create")
    @PreAuthorize("hasAnyRole('TENANT', 'LANDLORD')")
    public ResponseEntity<OperationsDTO.DisputeResponse> raiseDispute(
            @Valid @RequestBody OperationsDTO.DisputeRequest req,
            Authentication auth) {
        return ResponseEntity.ok(operationsService.raiseDispute(req, auth.getName()));
    }

    @GetMapping("/api/disputes/my")
    public ResponseEntity<List<OperationsDTO.DisputeResponse>> myDisputes(Authentication auth) {
        return ResponseEntity.ok(operationsService.getMyDisputes(auth.getName()));
    }

    @PatchMapping("/api/disputes/{disputeId}/resolve")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<OperationsDTO.DisputeResponse> resolveDispute(
            @PathVariable Long disputeId,
            @Valid @RequestBody OperationsDTO.DisputeResolveRequest req,
            Authentication auth) {
        return ResponseEntity.ok(operationsService.resolveDispute(disputeId, req, auth.getName()));
    }

    // ─── NOTIFICATIONS ────────────────────────────────────────
    @GetMapping("/api/notifications/my")
    public ResponseEntity<List<OperationsDTO.NotificationResponse>> myNotifications(Authentication auth) {
        return ResponseEntity.ok(auditAndNotificationService.getMyNotifications(auth.getName()));
    }

    @GetMapping("/api/notifications/unread-count")
    public ResponseEntity<Map<String, Long>> unreadCount(Authentication auth) {
        return ResponseEntity.ok(Map.of("count", auditAndNotificationService.getUnreadCount(auth.getName())));
    }

    @PatchMapping("/api/notifications/{id}/read")
    public ResponseEntity<OperationsDTO.NotificationResponse> markRead(@PathVariable Long id, Authentication auth) {
        return ResponseEntity.ok(auditAndNotificationService.markRead(id, auth.getName()));
    }

    @PatchMapping("/api/notifications/read-all")
    public ResponseEntity<Map<String, String>> markAllRead(Authentication auth) {
        auditAndNotificationService.markAllRead(auth.getName());
        return ResponseEntity.ok(Map.of("status", "ok"));
    }
}
