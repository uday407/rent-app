package com.rentapp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rentapp.dto.OperationsDTO;
import com.rentapp.entity.*;
import com.rentapp.exception.BadRequestException;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class OperationsService {

    private final PropertyVisitRepository visitRepository;
    private final AuditMediaRepository mediaRepository;
    private final DisputeRepository disputeRepository;
    private final PropertyRepository propertyRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final AuditAndNotificationService auditService;
    private final ObjectMapper objectMapper;

    @Value("${app.upload.dir:./uploads}")
    private String uploadDir;

    @Value("${app.media.storage:LOCAL}")
    private String mediaStorage;

    @Value("${app.media.cloudinary.cloud-name:}")
    private String cloudinaryCloudName;

    @Value("${app.media.cloudinary.api-key:}")
    private String cloudinaryApiKey;

    @Value("${app.media.cloudinary.api-secret:}")
    private String cloudinaryApiSecret;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    // ─── PROPERTY VISITS ──────────────────────────────────────

    @Transactional
    public OperationsDTO.VisitResponse requestVisit(OperationsDTO.VisitRequest req, String tenantEmail) {
        User tenant = userRepository.findByEmail(tenantEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        Property property = propertyRepository.findById(req.getPropertyId())
                .orElseThrow(() -> new ResourceNotFoundException("Property not found"));

        PropertyVisit visit = PropertyVisit.builder()
                .property(property)
                .tenant(tenant)
                .preferredDate(LocalDate.parse(req.getPreferredDate()))
                .preferredSlot(req.getPreferredSlot())
                .notes(req.getNotes())
                .status(PropertyVisit.VisitStatus.REQUESTED)
                .build();

        PropertyVisit saved = visitRepository.save(visit);
        auditService.notify(property.getLandlord(),
                "New Property Visit Request",
                tenant.getFullName() + " requested a visit to " + property.getName() + " on " + req.getPreferredDate(),
                Notification.NotificationType.GENERAL);
        return toVisitResponse(saved);
    }

    @Transactional
    public OperationsDTO.VisitResponse updateVisitStatus(Long visitId, PropertyVisit.VisitStatus status, String actorEmail) {
        PropertyVisit visit = visitRepository.findById(visitId)
                .orElseThrow(() -> new ResourceNotFoundException("Visit not found"));
        User actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (actor.getRole() == User.Role.TENANT && !visit.getTenant().getEmail().equals(actorEmail)) {
            throw new BadRequestException("Not authorized");
        }
        visit.setStatus(status);
        if (actor.getRole() == User.Role.FIELD_AGENT) {
            visit.setAgent(actor);
        }
        PropertyVisit saved = visitRepository.save(visit);

        auditService.notify(visit.getTenant(),
                "Visit Status Updated: " + status.name(),
                "Your visit for " + visit.getProperty().getName() + " is now " + status.name(),
                Notification.NotificationType.GENERAL);
        return toVisitResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<OperationsDTO.VisitResponse> getMyVisits(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.getRole() == User.Role.LANDLORD) {
            return visitRepository.findByPropertyLandlordOrderByCreatedAtDesc(user)
                    .stream().map(this::toVisitResponse).collect(Collectors.toList());
        } else if (user.getRole() == User.Role.ADMIN || user.getRole() == User.Role.FIELD_AGENT) {
            return visitRepository.findAllByOrderByCreatedAtDesc()
                    .stream().map(this::toVisitResponse).collect(Collectors.toList());
        }
        return visitRepository.findByTenantOrderByCreatedAtDesc(user)
                .stream().map(this::toVisitResponse).collect(Collectors.toList());
    }

    // ─── AUDIT MEDIA & FILE UPLOAD ────────────────────────────

    private static final java.util.Set<String> ALLOWED_UPLOAD_EXTENSIONS = java.util.Set.of(
            ".jpg", ".jpeg", ".png", ".webp", ".gif", ".jfif", ".heic", ".heif", ".avif", ".bmp", ".pdf"
    );

    public String storeUploadedFile(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Uploaded file cannot be empty");
        }
        String original = file.getOriginalFilename() != null ? file.getOriginalFilename() : "photo.jpg";
        String ext = original.contains(".") ? original.substring(original.lastIndexOf(".")).toLowerCase() : ".jpg";
        if (!ALLOWED_UPLOAD_EXTENSIONS.contains(ext)) {
            throw new BadRequestException("Unsupported file type (" + ext + "). Allowed: JPG, PNG, WEBP, GIF, HEIC, AVIF, PDF");
        }
        String contentType = file.getContentType();
        if (contentType != null && !contentType.isBlank()
                && !(contentType.startsWith("image/")
                || contentType.equalsIgnoreCase("application/pdf")
                || contentType.equalsIgnoreCase("application/octet-stream"))) {
            throw new BadRequestException("Invalid file content type (" + contentType + "). Only images and PDFs are permitted.");
        }

        if ("CLOUDINARY".equalsIgnoreCase(trimmed(mediaStorage)) && isCloudinaryConfigured()) {
            return uploadToCloudinary(file, contentType);
        }

        String safeName = UUID.randomUUID() + ext;

        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(dir);
        Path target = dir.resolve(safeName).normalize();
        if (!target.startsWith(dir)) {
            throw new BadRequestException("Invalid file path");
        }
        Files.copy(file.getInputStream(), target);
        return "/api/media/files/" + safeName;
    }

    private static String trimmed(String val) {
        return val == null ? "" : val.trim();
    }

    private boolean isCloudinaryConfigured() {
        return !trimmed(cloudinaryCloudName).isEmpty()
                && !trimmed(cloudinaryApiKey).isEmpty()
                && !trimmed(cloudinaryApiSecret).isEmpty();
    }

    private String uploadToCloudinary(MultipartFile file, String contentType) throws IOException {
        String cloudName = trimmed(cloudinaryCloudName);
        String apiKey = trimmed(cloudinaryApiKey);
        String apiSecret = trimmed(cloudinaryApiSecret);
        try {
            long timestamp = Instant.now().getEpochSecond();
            String folder = "rentapp";
            String toSign = "folder=" + folder + "&timestamp=" + timestamp + apiSecret;
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(toSign.getBytes(StandardCharsets.UTF_8));
            StringBuilder sig = new StringBuilder();
            for (byte b : digest) sig.append(String.format("%02x", b));

            String mime = (contentType != null && !contentType.isBlank() && !contentType.equalsIgnoreCase("application/octet-stream"))
                    ? contentType
                    : "image/jpeg";
            String dataUri = "data:" + mime + ";base64," + Base64.getEncoder().encodeToString(file.getBytes());

            String body = objectMapper.writeValueAsString(java.util.Map.of(
                    "file", dataUri,
                    "api_key", apiKey,
                    "timestamp", String.valueOf(timestamp),
                    "folder", folder,
                    "signature", sig.toString()
            ));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.cloudinary.com/v1_1/" + cloudName + "/auto/upload"))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(45))
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                JsonNode json = objectMapper.readTree(response.body());
                return json.get("secure_url").asText();
            }
            String errDetail = response.body();
            try {
                JsonNode errJson = objectMapper.readTree(response.body());
                if (errJson.has("error") && errJson.get("error").has("message")) {
                    errDetail = errJson.get("error").get("message").asText();
                }
            } catch (Exception ignored) {}
            log.error("Cloudinary upload failed HTTP {} for cloud '{}': {}", response.statusCode(), cloudName, response.body());
            throw new BadRequestException("Cloud media upload failed (HTTP " + response.statusCode() + "): " + errDetail);
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            log.error("Cloudinary upload exception", e);
            throw new BadRequestException("Cloud media upload failed: " + e.getMessage());
        }
    }

    @Transactional
    public OperationsDTO.MediaResponse addAuditMedia(OperationsDTO.MediaCreateRequest req, String uploaderEmail) {
        User uploader = userRepository.findByEmail(uploaderEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        AuditMedia.AuditMediaBuilder builder = AuditMedia.builder()
                .uploadedBy(uploader)
                .photoUrl(req.getPhotoUrl())
                .photoType(req.getPhotoType())
                .description(req.getDescription());

        if (req.getBookingId() != null) {
            Booking booking = bookingRepository.findById(req.getBookingId())
                    .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
            builder.booking(booking);
            builder.property(booking.getBed().getRoom().getProperty());
        } else if (req.getPropertyId() != null) {
            Property property = propertyRepository.findById(req.getPropertyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Property not found"));
            builder.property(property);
        }

        AuditMedia saved = mediaRepository.save(builder.build());
        auditService.logAction(uploaderEmail, uploader.getRole().name(),
                "AUDIT_MEDIA_UPLOADED", "AuditMedia", saved.getId(),
                "Type: " + saved.getPhotoType() + " | " + saved.getDescription());
        return toMediaResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<OperationsDTO.MediaResponse> getBookingMedia(Long bookingId, String requesterEmail) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
        User requester = userRepository.findByEmail(requesterEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        boolean allowed = requester.getRole() == User.Role.ADMIN
                || requester.getRole() == User.Role.FIELD_AGENT
                || booking.getTenant().getEmail().equals(requesterEmail)
                || booking.getBed().getRoom().getProperty().getLandlord().getEmail().equals(requesterEmail);
        if (!allowed) {
            throw new BadRequestException("Not authorized to view audit media for this booking");
        }
        return mediaRepository.findByBookingIdOrderByUploadedAtDesc(bookingId)
                .stream()
                .filter(m -> !Boolean.TRUE.equals(m.getHiddenByAdmin()))
                .map(this::toMediaResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<OperationsDTO.MediaResponse> getPropertyMedia(Long propertyId) {
        return mediaRepository.findByPropertyIdOrderByUploadedAtDesc(propertyId)
                .stream()
                .filter(m -> !Boolean.TRUE.equals(m.getHiddenByAdmin()))
                .map(this::toMediaResponse)
                .collect(Collectors.toList());
    }

    // ─── DISPUTES (HUMAN REVIEW REQUIRED) ─────────────────────

    @Transactional
    public OperationsDTO.DisputeResponse raiseDispute(OperationsDTO.DisputeRequest req, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        Booking booking = bookingRepository.findById(req.getBookingId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        boolean isParty = booking.getTenant().getEmail().equals(userEmail)
                || booking.getBed().getRoom().getProperty().getLandlord().getEmail().equals(userEmail);
        if (!isParty && user.getRole() != User.Role.ADMIN) {
            throw new BadRequestException("Only booking tenant or landlord can raise a dispute");
        }

        Dispute dispute = Dispute.builder()
                .booking(booking)
                .raisedBy(user)
                .title(req.getTitle())
                .description(req.getDescription())
                .disputedAmount(req.getDisputedAmount())
                .status(Dispute.DisputeStatus.OPEN)
                .build();
        Dispute saved = disputeRepository.save(dispute);

        auditService.logAction(userEmail, user.getRole().name(),
                "DISPUTE_RAISED", "Dispute", saved.getId(), saved.getTitle());
        return toDisputeResponse(saved);
    }

    @Transactional
    public OperationsDTO.DisputeResponse resolveDispute(Long disputeId, OperationsDTO.DisputeResolveRequest req, String adminEmail) {
        Dispute dispute = disputeRepository.findById(disputeId)
                .orElseThrow(() -> new ResourceNotFoundException("Dispute not found"));

        dispute.setStatus(req.getStatus());
        dispute.setAdminResolutionNotes(req.getAdminResolutionNotes());
        dispute.setResolvedAt(LocalDateTime.now());
        Dispute saved = disputeRepository.save(dispute);

        auditService.notify(dispute.getRaisedBy(),
                "Dispute Resolved: " + dispute.getTitle(),
                "Admin decision (" + req.getStatus().name() + "): " + req.getAdminResolutionNotes(),
                Notification.NotificationType.GENERAL);
        auditService.logAction(adminEmail, "ADMIN",
                "DISPUTE_RESOLVED", "Dispute", disputeId, req.getStatus() + " - " + req.getAdminResolutionNotes());

        return toDisputeResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<OperationsDTO.DisputeResponse> getMyDisputes(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.getRole() == User.Role.ADMIN) {
            return disputeRepository.findAllByOrderByCreatedAtDesc()
                    .stream().map(this::toDisputeResponse).collect(Collectors.toList());
        }
        return disputeRepository.findByRaisedByOrderByCreatedAtDesc(user)
                .stream().map(this::toDisputeResponse).collect(Collectors.toList());
    }

    private OperationsDTO.VisitResponse toVisitResponse(PropertyVisit v) {
        OperationsDTO.VisitResponse res = new OperationsDTO.VisitResponse();
        res.setId(v.getId());
        res.setPropertyId(v.getProperty().getId());
        res.setPropertyName(v.getProperty().getName());
        res.setPropertyArea(v.getProperty().getArea());
        res.setTenantId(v.getTenant().getId());
        res.setTenantName(v.getTenant().getFullName());
        res.setPreferredDate(v.getPreferredDate().toString());
        res.setPreferredSlot(v.getPreferredSlot());
        res.setStatus(v.getStatus().name());
        res.setNotes(v.getNotes());
        if (v.getCreatedAt() != null) res.setCreatedAt(v.getCreatedAt().toString());
        return res;
    }

    public OperationsDTO.MediaResponse toMediaResponse(AuditMedia m) {
        OperationsDTO.MediaResponse res = new OperationsDTO.MediaResponse();
        res.setId(m.getId());
        if (m.getBooking() != null) res.setBookingId(m.getBooking().getId());
        if (m.getProperty() != null) res.setPropertyId(m.getProperty().getId());
        if (m.getUploadedBy() != null) {
            res.setUploadedByName(m.getUploadedBy().getFullName());
            res.setUploadedByRole(m.getUploadedBy().getRole().name());
        }
        res.setPhotoUrl(m.getPhotoUrl());
        res.setPhotoType(m.getPhotoType().name());
        res.setDescription(m.getDescription());
        res.setHiddenByAdmin(Boolean.TRUE.equals(m.getHiddenByAdmin()));
        res.setModerationReason(m.getModerationReason());
        res.setModeratedBy(m.getModeratedBy());
        if (m.getUploadedAt() != null) res.setUploadedAt(m.getUploadedAt().toString());
        return res;
    }

    private OperationsDTO.DisputeResponse toDisputeResponse(Dispute d) {
        OperationsDTO.DisputeResponse res = new OperationsDTO.DisputeResponse();
        res.setId(d.getId());
        res.setBookingId(d.getBooking().getId());
        res.setPropertyName(d.getBooking().getBed().getRoom().getProperty().getName());
        res.setBedNumber(d.getBooking().getBed().getBedNumber());
        res.setRaisedById(d.getRaisedBy().getId());
        res.setRaisedByName(d.getRaisedBy().getFullName());
        res.setTitle(d.getTitle());
        res.setDescription(d.getDescription());
        res.setDisputedAmount(d.getDisputedAmount());
        res.setStatus(d.getStatus().name());
        res.setAdminResolutionNotes(d.getAdminResolutionNotes());
        if (d.getCreatedAt() != null) res.setCreatedAt(d.getCreatedAt().toString());
        if (d.getResolvedAt() != null) res.setResolvedAt(d.getResolvedAt().toString());
        return res;
    }
}
