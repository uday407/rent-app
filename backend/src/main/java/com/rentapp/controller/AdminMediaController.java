package com.rentapp.controller;

import com.rentapp.dto.OperationsDTO;
import com.rentapp.service.AdminMediaService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/media")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminMediaController {

    private final AdminMediaService adminMediaService;

    @PostMapping("/listing/add")
    public ResponseEntity<Map<String, Object>> addListingPhoto(
            @Valid @RequestBody ListingPhotoActionRequest req,
            Authentication auth) {
        return ResponseEntity.ok(adminMediaService.addListingPhoto(
                req.getTargetType(), req.getTargetId(), req.getPhotoUrl(), req.getReason(), auth.getName()));
    }

    @PostMapping("/listing/remove")
    public ResponseEntity<Map<String, Object>> removeListingPhoto(
            @Valid @RequestBody ListingPhotoActionRequest req,
            Authentication auth) {
        return ResponseEntity.ok(adminMediaService.removeListingPhoto(
                req.getTargetType(), req.getTargetId(), req.getPhotoUrl(), req.getReason(), auth.getName()));
    }

    @GetMapping("/audit")
    public ResponseEntity<List<OperationsDTO.MediaResponse>> allAuditMedia() {
        return ResponseEntity.ok(adminMediaService.getAllAuditMedia());
    }

    @PatchMapping("/audit/{mediaId}/moderate")
    public ResponseEntity<OperationsDTO.MediaResponse> moderateAuditMedia(
            @PathVariable Long mediaId,
            @RequestBody AuditModerationRequest req,
            Authentication auth) {
        return ResponseEntity.ok(adminMediaService.moderateAuditMedia(
                mediaId, Boolean.TRUE.equals(req.getHidden()), req.getReason(), auth.getName()));
    }

    @DeleteMapping("/audit/{mediaId}")
    public ResponseEntity<Map<String, String>> deleteAuditMedia(
            @PathVariable Long mediaId,
            @RequestParam(required = false) String reason,
            Authentication auth) {
        adminMediaService.deleteAuditMedia(mediaId, reason, auth.getName());
        return ResponseEntity.ok(Map.of("message", "Audit media permanently deleted and logged"));
    }

    @Data
    public static class ListingPhotoActionRequest {
        @NotNull
        private AdminMediaService.TargetType targetType;
        @NotNull
        private Long targetId;
        @NotBlank
        private String photoUrl;
        private String reason;
    }

    @Data
    public static class AuditModerationRequest {
        @NotNull
        private Boolean hidden;
        private String reason;
    }
}
