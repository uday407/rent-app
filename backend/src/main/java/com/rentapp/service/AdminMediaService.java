package com.rentapp.service;

import com.rentapp.dto.OperationsDTO;
import com.rentapp.entity.*;
import com.rentapp.exception.BadRequestException;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.AuditMediaRepository;
import com.rentapp.repository.BedRepository;
import com.rentapp.repository.DisputeRepository;
import com.rentapp.repository.PropertyRepository;
import com.rentapp.repository.RoomRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminMediaService {

    public enum TargetType {
        PROPERTY_COVER,
        PROPERTY_GALLERY,
        ROOM,
        BED
    }

    private final PropertyRepository propertyRepository;
    private final RoomRepository roomRepository;
    private final BedRepository bedRepository;
    private final AuditMediaRepository auditMediaRepository;
    private final DisputeRepository disputeRepository;
    private final AuditAndNotificationService auditService;
    private final OperationsService operationsService;
    private final PropertySearchCache propertySearchCache;

    @Transactional
    public Map<String, Object> addListingPhoto(TargetType targetType, Long targetId, String photoUrl, String reason, String adminEmail) {
        if (photoUrl == null || photoUrl.isBlank()) {
            throw new BadRequestException("Photo URL is required");
        }
        String cleanUrl = photoUrl.trim();
        String note = (reason == null || reason.isBlank()) ? "Added by Admin" : reason.trim();

        Property property;
        String updatedPhotoUrls = "";
        String updatedCoverUrl = null;

        switch (targetType) {
            case PROPERTY_COVER -> {
                property = getProperty(targetId);
                property.setCoverPhotoUrl(cleanUrl);
                property.setPhotoUrls(appendCsvUrl(property.getPhotoUrls(), cleanUrl));
                propertyRepository.save(property);
                propertySearchCache.evictAllAfterCommit();
                updatedCoverUrl = property.getCoverPhotoUrl();
                updatedPhotoUrls = property.getPhotoUrls();
            }
            case PROPERTY_GALLERY -> {
                property = getProperty(targetId);
                property.setPhotoUrls(appendCsvUrl(property.getPhotoUrls(), cleanUrl));
                if (property.getCoverPhotoUrl() == null || property.getCoverPhotoUrl().isBlank()) {
                    property.setCoverPhotoUrl(cleanUrl);
                }
                propertyRepository.save(property);
                propertySearchCache.evictAllAfterCommit();
                updatedCoverUrl = property.getCoverPhotoUrl();
                updatedPhotoUrls = property.getPhotoUrls();
            }
            case ROOM -> {
                Room room = roomRepository.findById(targetId)
                        .orElseThrow(() -> new ResourceNotFoundException("Room not found: " + targetId));
                property = room.getProperty();
                room.setPhotoUrls(appendCsvUrl(room.getPhotoUrls(), cleanUrl));
                roomRepository.save(room);
                propertySearchCache.evictAllAfterCommit();
                updatedPhotoUrls = room.getPhotoUrls();
            }
            case BED -> {
                Bed bed = bedRepository.findById(targetId)
                        .orElseThrow(() -> new ResourceNotFoundException("Bed not found: " + targetId));
                property = bed.getRoom().getProperty();
                if (bed.getPhotoUrl() == null || bed.getPhotoUrl().isBlank()) {
                    bed.setPhotoUrl(cleanUrl);
                }
                bed.setPhotoUrls(appendCsvUrl(bed.getPhotoUrls(), cleanUrl));
                bedRepository.save(bed);
                propertySearchCache.evictAllAfterCommit();
                updatedCoverUrl = bed.getPhotoUrl();
                updatedPhotoUrls = bed.getPhotoUrls();
            }
            default -> throw new BadRequestException("Unsupported targetType");
        }

        auditService.logAction(adminEmail, "ADMIN", "ADMIN_PHOTO_ADDED", targetType.name(), targetId,
                "Added photo: " + cleanUrl + " | Reason: " + note);
        auditService.notify(property.getLandlord(),
                "Listing Photo Added by Admin",
                "Admin added a photo to " + property.getName() + " (" + targetType.name() + "). Note: " + note,
                Notification.NotificationType.GENERAL);

        return Map.of(
                "message", "Photo added and logged",
                "targetType", targetType.name(),
                "targetId", targetId,
                "coverPhotoUrl", updatedCoverUrl != null ? updatedCoverUrl : "",
                "photoUrls", updatedPhotoUrls != null ? updatedPhotoUrls : ""
        );
    }

    @Transactional
    public Map<String, Object> removeListingPhoto(TargetType targetType, Long targetId, String photoUrl, String reason, String adminEmail) {
        if (photoUrl == null || photoUrl.isBlank()) {
            throw new BadRequestException("Photo URL is required");
        }
        if (reason == null || reason.isBlank()) {
            throw new BadRequestException("Moderation reason is required to remove a listing photo");
        }
        String cleanUrl = photoUrl.trim();
        String note = reason.trim();

        Property property;
        String updatedPhotoUrls = "";
        String updatedCoverUrl = null;

        switch (targetType) {
            case PROPERTY_COVER -> {
                property = getProperty(targetId);
                if (cleanUrl.equals(property.getCoverPhotoUrl())) {
                    property.setCoverPhotoUrl(null);
                }
                property.setPhotoUrls(removeCsvUrl(property.getPhotoUrls(), cleanUrl));
                propertyRepository.save(property);
                propertySearchCache.evictAllAfterCommit();
                updatedCoverUrl = property.getCoverPhotoUrl();
                updatedPhotoUrls = property.getPhotoUrls();
            }
            case PROPERTY_GALLERY -> {
                property = getProperty(targetId);
                property.setPhotoUrls(removeCsvUrl(property.getPhotoUrls(), cleanUrl));
                if (cleanUrl.equals(property.getCoverPhotoUrl())) {
                    property.setCoverPhotoUrl(null);
                }
                propertyRepository.save(property);
                propertySearchCache.evictAllAfterCommit();
                updatedCoverUrl = property.getCoverPhotoUrl();
                updatedPhotoUrls = property.getPhotoUrls();
            }
            case ROOM -> {
                Room room = roomRepository.findById(targetId)
                        .orElseThrow(() -> new ResourceNotFoundException("Room not found: " + targetId));
                property = room.getProperty();
                room.setPhotoUrls(removeCsvUrl(room.getPhotoUrls(), cleanUrl));
                roomRepository.save(room);
                propertySearchCache.evictAllAfterCommit();
                updatedPhotoUrls = room.getPhotoUrls();
            }
            case BED -> {
                Bed bed = bedRepository.findById(targetId)
                        .orElseThrow(() -> new ResourceNotFoundException("Bed not found: " + targetId));
                property = bed.getRoom().getProperty();
                if (cleanUrl.equals(bed.getPhotoUrl())) {
                    bed.setPhotoUrl(null);
                }
                bed.setPhotoUrls(removeCsvUrl(bed.getPhotoUrls(), cleanUrl));
                if ((bed.getPhotoUrl() == null || bed.getPhotoUrl().isBlank()) && bed.getPhotoUrls() != null && !bed.getPhotoUrls().isBlank()) {
                    bed.setPhotoUrl(bed.getPhotoUrls().split(",")[0].trim());
                }
                bedRepository.save(bed);
                propertySearchCache.evictAllAfterCommit();
                updatedCoverUrl = bed.getPhotoUrl();
                updatedPhotoUrls = bed.getPhotoUrls();
            }
            default -> throw new BadRequestException("Unsupported targetType");
        }

        auditService.logAction(adminEmail, "ADMIN", "ADMIN_PHOTO_REMOVED", targetType.name(), targetId,
                "Removed photo: " + cleanUrl + " | Reason: " + note);
        auditService.notify(property.getLandlord(),
                "Listing Photo Removed by Admin",
                "Admin removed a photo from " + property.getName() + " (" + targetType.name() + "). Reason: " + note,
                Notification.NotificationType.GENERAL);

        return Map.of(
                "message", "Photo removed and logged",
                "targetType", targetType.name(),
                "targetId", targetId,
                "coverPhotoUrl", updatedCoverUrl != null ? updatedCoverUrl : "",
                "photoUrls", updatedPhotoUrls != null ? updatedPhotoUrls : ""
        );
    }

    @Transactional(readOnly = true)
    public List<OperationsDTO.MediaResponse> getAllAuditMedia() {
        return auditMediaRepository.findAllByOrderByUploadedAtDesc()
                .stream()
                .map(operationsService::toMediaResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public OperationsDTO.MediaResponse moderateAuditMedia(Long mediaId, boolean hidden, String reason, String adminEmail) {
        AuditMedia media = auditMediaRepository.findById(mediaId)
                .orElseThrow(() -> new ResourceNotFoundException("Audit media not found: " + mediaId));

        if (hidden && (reason == null || reason.isBlank())) {
            throw new BadRequestException("Moderation reason is required when hiding evidence media");
        }

        String note = reason != null ? reason.trim() : "";
        media.setHiddenByAdmin(hidden);
        media.setModerationReason(hidden ? note : null);
        media.setModeratedBy(adminEmail);
        AuditMedia saved = auditMediaRepository.save(media);

        auditService.logAction(adminEmail, "ADMIN",
                hidden ? "ADMIN_AUDIT_MEDIA_HIDDEN" : "ADMIN_AUDIT_MEDIA_RESTORED",
                "AuditMedia", mediaId,
                (hidden ? "Hidden" : "Restored") + (note.isBlank() ? "" : " | Reason: " + note));

        if (hidden && media.getUploadedBy() != null) {
            auditService.notify(media.getUploadedBy(),
                    "Uploaded Photo Hidden by Admin",
                    "An uploaded audit/listing photo (#" + mediaId + ") was flagged/hidden. Reason: " + note,
                    Notification.NotificationType.GENERAL);
        }
        return operationsService.toMediaResponse(saved);
    }

    @Transactional
    public void deleteAuditMedia(Long mediaId, String reason, String adminEmail) {
        AuditMedia media = auditMediaRepository.findById(mediaId)
                .orElseThrow(() -> new ResourceNotFoundException("Audit media not found: " + mediaId));
        if (reason == null || reason.isBlank()) {
            throw new BadRequestException("Moderation reason is required to permanently delete media");
        }
        if (media.getBooking() != null) {
            boolean hasOpenDispute = disputeRepository.findByBookingIdOrderByCreatedAtDesc(media.getBooking().getId())
                    .stream().anyMatch(d -> d.getStatus() == Dispute.DisputeStatus.OPEN);
            if (hasOpenDispute) {
                throw new BadRequestException("Cannot delete audit photo while a dispute is OPEN on Booking #"
                        + media.getBooking().getId() + ". Hide it instead until the dispute is resolved.");
            }
        }
        String note = reason.trim();
        auditService.logAction(adminEmail, "ADMIN", "ADMIN_AUDIT_MEDIA_DELETED", "AuditMedia", mediaId,
                "Deleted " + media.getPhotoType() + " (" + media.getPhotoUrl() + ") | Reason: " + note);
        if (media.getUploadedBy() != null) {
            auditService.notify(media.getUploadedBy(),
                    "Uploaded Photo Deleted by Admin",
                    "Uploaded photo #" + mediaId + " (" + media.getPhotoType() + ") was permanently removed. Reason: " + note,
                    Notification.NotificationType.GENERAL);
        }
        auditMediaRepository.delete(media);
    }

    private Property getProperty(Long propertyId) {
        return propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResourceNotFoundException("Property not found: " + propertyId));
    }

    private String appendCsvUrl(String existing, String urlToAdd) {
        LinkedHashSet<String> set = parseCsv(existing);
        set.add(urlToAdd);
        return String.join(",", set);
    }

    private String removeCsvUrl(String existing, String urlToRemove) {
        LinkedHashSet<String> set = parseCsv(existing);
        set.remove(urlToRemove);
        return String.join(",", set);
    }

    private LinkedHashSet<String> parseCsv(String csv) {
        LinkedHashSet<String> set = new LinkedHashSet<>();
        if (csv != null && !csv.isBlank()) {
            for (String part : csv.split(",")) {
                String trimmed = part.trim();
                if (!trimmed.isEmpty()) set.add(trimmed);
            }
        }
        return set;
    }
}
