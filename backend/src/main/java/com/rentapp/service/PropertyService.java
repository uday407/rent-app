package com.rentapp.service;

import com.rentapp.dto.BedDTO;
import com.rentapp.dto.PropertyDTO;
import com.rentapp.dto.RoomDTO;
import com.rentapp.entity.*;
import com.rentapp.exception.BadRequestException;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.*;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class PropertyService {

    private final PropertyRepository propertyRepository;
    private final RoomRepository roomRepository;
    private final BedRepository bedRepository;
    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final AuditMediaRepository auditMediaRepository;
    private final BookingRepository bookingRepository;
    private final LeaseRepository leaseRepository;
    private final PropertyVisitRepository propertyVisitRepository;
    private final MaintenanceTicketRepository maintenanceTicketRepository;
    private final AuditAndNotificationService auditService;
    private final PropertySearchCache propertySearchCache;

    @Transactional
    public PropertyDTO.Response createProperty(PropertyDTO.CreateRequest request, String landlordEmail) {
        User landlord = userRepository.findByEmail(landlordEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Landlord not found"));

        if (landlord.getRole() != User.Role.LANDLORD && landlord.getRole() != User.Role.ADMIN) {
            throw new BadRequestException("Only landlords can add properties");
        }

        Property property = Property.builder()
                .landlord(landlord)
                .name(request.getName().trim())
                .addressLine(request.getAddressLine().trim())
                .city(request.getCity().trim())
                .area(request.getArea().trim())
                .pincode(request.getPincode())
                .landmark(request.getLandmark())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .propertyType(request.getPropertyType() != null ? request.getPropertyType() : Property.PropertyType.SHARED_FLAT)
                .furnishing(request.getFurnishing() != null ? request.getFurnishing() : Property.FurnishingType.FULLY_FURNISHED)
                .description(request.getDescription())
                .amenities(request.getAmenities())
                .houseRules(request.getHouseRules())
                .coverPhotoUrl(request.getCoverPhotoUrl())
                .photoUrls(request.getPhotoUrls())
                .houseItems(request.getHouseItems())
                .houseFacing(request.getHouseFacing())
                .genderPreference(request.getGenderPreference() != null ? request.getGenderPreference() : "CO_ED")
                .foodPolicy(request.getFoodPolicy())
                .status(Property.PropertyStatus.PENDING_VERIFICATION)
                .build();

        Property saved = propertyRepository.save(property);
        propertySearchCache.evictAllAfterCommit();
        auditService.logAction(landlordEmail, landlord.getRole().name(),
                "PROPERTY_CREATED", "Property", saved.getId(), "Created property: " + saved.getName());
        log.info("Property created by {}: {}", landlordEmail, saved.getName());
        return toResponse(saved, false);
    }

    @Transactional(readOnly = true)
    @Cacheable(
            cacheNames = PropertySearchCache.APPROVED_SEARCH_CACHE,
            key = "T(com.rentapp.service.PropertySearchCache).buildKey(#city, #area, #maxRent, #furnishing, #propertyType, #availableOnly, null, null)"
    )
    public List<PropertyDTO.Response> searchProperties(
            String city, String area, BigDecimal maxRent,
            Property.FurnishingType furnishing, Property.PropertyType propertyType, Boolean availableOnly) {
        return searchProperties(city, area, maxRent, furnishing, propertyType, availableOnly, null, null);
    }

    @Transactional(readOnly = true)
    @Cacheable(
            cacheNames = PropertySearchCache.APPROVED_SEARCH_CACHE,
            key = "T(com.rentapp.service.PropertySearchCache).buildKey(#city, #area, #maxRent, #furnishing, #propertyType, #availableOnly, #houseFacing, #genderPreference)"
    )
    public List<PropertyDTO.Response> searchProperties(
            String city, String area, BigDecimal maxRent,
            Property.FurnishingType furnishing, Property.PropertyType propertyType, Boolean availableOnly,
            String houseFacing, String genderPreference) {

        Specification<Property> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("status"), Property.PropertyStatus.APPROVED));

            if (city != null && !city.isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("city")), "%" + city.trim().toLowerCase() + "%"));
            }
            if (area != null && !area.isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("area")), "%" + area.trim().toLowerCase() + "%"));
            }
            if (furnishing != null) {
                predicates.add(cb.equal(root.get("furnishing"), furnishing));
            }
            if (propertyType != null) {
                predicates.add(cb.equal(root.get("propertyType"), propertyType));
            }
            if (houseFacing != null && !houseFacing.isBlank() && !"ANY".equalsIgnoreCase(houseFacing)) {
                predicates.add(cb.equal(cb.upper(root.get("houseFacing")), houseFacing.trim().toUpperCase()));
            }
            if (genderPreference != null && !genderPreference.isBlank() && !"ALL".equalsIgnoreCase(genderPreference)) {
                predicates.add(cb.equal(cb.upper(root.get("genderPreference")), genderPreference.trim().toUpperCase()));
            }
            if (maxRent != null || Boolean.TRUE.equals(availableOnly)) {
                Join<Property, Room> roomJoin = root.join("rooms");
                Join<Room, Bed> bedJoin = roomJoin.join("beds");
                if (maxRent != null) {
                    predicates.add(cb.lessThanOrEqualTo(bedJoin.get("monthlyRent"), maxRent));
                }
                if (Boolean.TRUE.equals(availableOnly)) {
                    predicates.add(cb.equal(bedJoin.get("status"), Bed.BedStatus.AVAILABLE));
                }
                query.distinct(true);
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return propertyRepository.findAll(spec).stream()
                .map(p -> toResponse(p, true))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public PropertyDTO.Response getPropertyDetails(Long id) {
        Property property = propertyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Property not found: " + id));
        return toResponse(property, true);
    }

    @Transactional(readOnly = true)
    public List<PropertyDTO.Response> getLandlordProperties(String landlordEmail) {
        User landlord = userRepository.findByEmail(landlordEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return propertyRepository.findByLandlord(landlord).stream()
                .map(p -> toResponse(p, true))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<PropertyDTO.Response> getPropertiesForVerification() {
        return propertyRepository.findByStatusIn(List.of(
                Property.PropertyStatus.PENDING_VERIFICATION,
                Property.PropertyStatus.VERIFIED
        )).stream().map(p -> toResponse(p, true)).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<PropertyDTO.Response> getAllPropertiesAdmin() {
        return propertyRepository.findAll().stream()
                .map(p -> toResponse(p, true))
                .collect(Collectors.toList());
    }

    @Transactional
    public PropertyDTO.Response verifyProperty(Long propertyId, PropertyDTO.VerificationRequest req, String agentEmail) {
        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResourceNotFoundException("Property not found"));
        User agent = userRepository.findByEmail(agentEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Agent not found"));

        property.setAgent(agent);
        property.setVerifiedAt(LocalDateTime.now());
        String summary = String.format("Address:%s | Amenities:%s | Rooms:%s | Notes: %s",
                Boolean.TRUE.equals(req.getAddressVerified()) ? "OK" : "CHECK",
                Boolean.TRUE.equals(req.getAmenitiesVerified()) ? "OK" : "CHECK",
                Boolean.TRUE.equals(req.getRoomCountVerified()) ? "OK" : "CHECK",
                req.getVerificationNotes());
        property.setVerificationNotes(summary);

        if (req.getPhotoUrl() != null && !req.getPhotoUrl().isBlank()) {
            if (property.getCoverPhotoUrl() == null || property.getCoverPhotoUrl().isBlank()) {
                property.setCoverPhotoUrl(req.getPhotoUrl());
            }
            auditMediaRepository.save(AuditMedia.builder()
                    .property(property)
                    .uploadedBy(agent)
                    .photoUrl(req.getPhotoUrl())
                    .photoType(AuditMedia.PhotoType.VERIFICATION)
                    .description("Field verification photo: " + req.getVerificationNotes())
                    .build());
        }

        property.setStatus(Property.PropertyStatus.VERIFIED);
        Property saved = propertyRepository.save(property);
        propertySearchCache.evictAllAfterCommit();

        auditService.notify(property.getLandlord(),
                "Property Verified by Field Agent",
                "Your property '" + property.getName() + "' passed field verification and awaits final Admin approval.",
                Notification.NotificationType.GENERAL);
        auditService.logAction(agentEmail, agent.getRole().name(),
                "PROPERTY_VERIFIED", "Property", propertyId, summary);

        return toResponse(saved, true);
    }

    @Transactional
    public PropertyDTO.Response updatePropertyStatus(Long propertyId, Property.PropertyStatus status, String adminEmail) {
        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResourceNotFoundException("Property not found"));

        property.setStatus(status);
        property.setPausedByAdmin(status == Property.PropertyStatus.INACTIVE);
        Property saved = propertyRepository.save(property);
        propertySearchCache.evictAllAfterCommit();

        auditService.notify(property.getLandlord(),
                "Property Status Updated: " + status.name(),
                "Your property '" + property.getName() + "' status is now " + status.name() + ".",
                Notification.NotificationType.PROPERTY_APPROVED);
        auditService.logAction(adminEmail, "ADMIN",
                "PROPERTY_STATUS_CHANGED", "Property", propertyId, "Status -> " + status.name());

        return toResponse(saved, true);
    }

    @Transactional
    public PropertyDTO.Response toggleLandlordListingActive(Long propertyId, boolean active, String actorEmail) {
        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResourceNotFoundException("Property not found"));
        User actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (actor.getRole() != User.Role.ADMIN && !property.getLandlord().getEmail().equals(actorEmail)) {
            throw new BadRequestException("You can only pause or resume your own properties");
        }

        if (!active) {
            if (property.getStatus() != Property.PropertyStatus.APPROVED && property.getStatus() != Property.PropertyStatus.INACTIVE) {
                throw new BadRequestException("Only APPROVED properties can be paused temporarily");
            }
            property.setStatus(Property.PropertyStatus.INACTIVE);
            property.setPausedByAdmin(actor.getRole() == User.Role.ADMIN);
            auditService.logAction(actorEmail, actor.getRole().name(),
                    "PROPERTY_PAUSED", "Property", propertyId, "Temporarily hidden from tenants for maintenance/no-rent");
        } else {
            if (property.getStatus() != Property.PropertyStatus.INACTIVE) {
                throw new BadRequestException("Only paused (INACTIVE) properties can be resumed directly");
            }
            if (Boolean.TRUE.equals(property.getPausedByAdmin()) && actor.getRole() != User.Role.ADMIN) {
                throw new BadRequestException("This listing was paused by Admin. Please contact Admin to re-publish.");
            }
            property.setStatus(Property.PropertyStatus.APPROVED);
            property.setPausedByAdmin(false);
            auditService.logAction(actorEmail, actor.getRole().name(),
                    "PROPERTY_RESUMED", "Property", propertyId, "Re-published listing for tenants");
        }

        Property saved = propertyRepository.save(property);
        propertySearchCache.evictAllAfterCommit();
        return toResponse(saved, true);
    }

    @Transactional
    public void deleteProperty(Long propertyId, String actorEmail) {
        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResourceNotFoundException("Property not found"));
        User actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (actor.getRole() != User.Role.ADMIN && !property.getLandlord().getEmail().equals(actorEmail)) {
            throw new BadRequestException("You do not have permission to delete this property");
        }

        if (bookingRepository.existsByBedRoomPropertyId(propertyId) || leaseRepository.existsByBedRoomPropertyId(propertyId)) {
            throw new BadRequestException("This property has booking or lease history and cannot be permanently deleted. Pause or Reject it instead so tenants cannot see it.");
        }

        String propName = property.getName();
        User landlord = property.getLandlord();

        auditMediaRepository.deleteAll(auditMediaRepository.findByPropertyIdOrderByUploadedAtDesc(propertyId));
        propertyVisitRepository.deleteAll(propertyVisitRepository.findByPropertyId(propertyId));
        maintenanceTicketRepository.deleteAll(maintenanceTicketRepository.findByPropertyIdOrderByCreatedAtDesc(propertyId));
        propertyRepository.delete(property);
        propertySearchCache.evictAllAfterCommit();

        auditService.logAction(actorEmail, actor.getRole().name(),
                "PROPERTY_DELETED", "Property", propertyId, "Permanently removed property: " + propName);
        if (actor.getRole() == User.Role.ADMIN && landlord != null && !landlord.getEmail().equals(actorEmail)) {
            auditService.notify(landlord,
                    "Property Removed: " + propName,
                    "Your property '" + propName + "' was permanently removed by Admin.",
                    Notification.NotificationType.GENERAL);
        }
    }

    @Transactional
    public RoomDTO.Response createRoom(RoomDTO.CreateRequest request, String userEmail) {
        Property property = propertyRepository.findById(request.getPropertyId())
                .orElseThrow(() -> new ResourceNotFoundException("Property not found"));
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (user.getRole() != User.Role.ADMIN && !property.getLandlord().getEmail().equals(userEmail)) {
            throw new BadRequestException("You can only add rooms to your own properties");
        }

        Room room = Room.builder()
                .property(property)
                .roomNumber(request.getRoomNumber().trim())
                .totalBeds(request.getTotalBeds())
                .roomType(request.getRoomType() != null ? request.getRoomType() : Room.RoomType.SHARED)
                .amenities(request.getAmenities())
                .description(request.getDescription())
                .photoUrls(request.getPhotoUrls())
                .includedItems(request.getIncludedItems())
                .build();

        Room saved = roomRepository.save(room);
        propertySearchCache.evictAllAfterCommit();
        auditService.logAction(userEmail, user.getRole().name(),
                "ROOM_CREATED", "Room", saved.getId(), "Added room " + saved.getRoomNumber() + " to " + property.getName());
        return toRoomResponse(saved);
    }

    @Transactional
    public BedDTO.Response createBed(BedDTO.CreateRequest request, String userEmail) {
        Room room = roomRepository.findById(request.getRoomId())
                .orElseThrow(() -> new ResourceNotFoundException("Room not found"));
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (user.getRole() != User.Role.ADMIN && !room.getProperty().getLandlord().getEmail().equals(userEmail)) {
            throw new BadRequestException("You can only add beds to your own properties");
        }

        Bed bed = Bed.builder()
                .room(room)
                .bedNumber(request.getBedNumber().trim())
                .monthlyRent(request.getMonthlyRent())
                .depositAmount(request.getDepositAmount() != null ? request.getDepositAmount() : request.getMonthlyRent())
                .description(request.getDescription())
                .photoUrl(request.getPhotoUrl())
                .photoUrls(request.getPhotoUrls())
                .includedItems(request.getIncludedItems())
                .status(Bed.BedStatus.AVAILABLE)
                .build();

        Bed saved = bedRepository.save(bed);
        propertySearchCache.evictAllAfterCommit();
        auditService.logAction(userEmail, user.getRole().name(),
                "BED_CREATED", "Bed", saved.getId(), "Added bed " + saved.getBedNumber() + " in room " + room.getRoomNumber());
        return toBedResponse(saved);
    }

    @Transactional
    public PropertyDTO.Response updatePropertyMediaAndItems(Long propertyId, PropertyDTO.MediaItemsUpdateRequest req, String userEmail) {
        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResourceNotFoundException("Property not found"));
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.getRole() != User.Role.ADMIN && !property.getLandlord().getEmail().equals(userEmail)) {
            throw new BadRequestException("You can only update your own properties");
        }
        if (req.getCoverPhotoUrl() != null) property.setCoverPhotoUrl(req.getCoverPhotoUrl());
        if (req.getPhotoUrls() != null) property.setPhotoUrls(req.getPhotoUrls());
        if (req.getHouseItems() != null) property.setHouseItems(req.getHouseItems());
        if (req.getAmenities() != null) property.setAmenities(req.getAmenities());
        if (req.getAddressLine() != null && !req.getAddressLine().isBlank()) property.setAddressLine(req.getAddressLine().trim());
        if (req.getArea() != null && !req.getArea().isBlank()) property.setArea(req.getArea().trim());
        if (req.getCity() != null && !req.getCity().isBlank()) property.setCity(req.getCity().trim());
        if (req.getPincode() != null) property.setPincode(req.getPincode().trim());
        if (req.getLatitude() != null) property.setLatitude(req.getLatitude());
        if (req.getLongitude() != null) property.setLongitude(req.getLongitude());
        Property saved = propertyRepository.save(property);
        propertySearchCache.evictAllAfterCommit();
        return toResponse(saved, true);
    }

    @Transactional
    public RoomDTO.Response updateRoomMediaAndItems(Long roomId, RoomDTO.UpdateMediaItemsRequest req, String userEmail) {
        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new ResourceNotFoundException("Room not found"));
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.getRole() != User.Role.ADMIN && !room.getProperty().getLandlord().getEmail().equals(userEmail)) {
            throw new BadRequestException("You can only update your own rooms");
        }
        if (req.getPhotoUrls() != null) room.setPhotoUrls(req.getPhotoUrls());
        if (req.getIncludedItems() != null) room.setIncludedItems(req.getIncludedItems());
        if (req.getAmenities() != null) room.setAmenities(req.getAmenities());
        if (req.getDescription() != null) room.setDescription(req.getDescription());
        Room saved = roomRepository.save(room);
        propertySearchCache.evictAllAfterCommit();
        return toRoomResponse(saved);
    }

    @Transactional
    public BedDTO.Response updateBedMediaAndItems(Long bedId, BedDTO.UpdateMediaItemsRequest req, String userEmail) {
        Bed bed = bedRepository.findById(bedId)
                .orElseThrow(() -> new ResourceNotFoundException("Bed not found"));
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.getRole() != User.Role.ADMIN && !bed.getRoom().getProperty().getLandlord().getEmail().equals(userEmail)) {
            throw new BadRequestException("You can only update your own beds");
        }
        if (req.getPhotoUrl() != null) bed.setPhotoUrl(req.getPhotoUrl());
        if (req.getPhotoUrls() != null) bed.setPhotoUrls(req.getPhotoUrls());
        if (req.getIncludedItems() != null) bed.setIncludedItems(req.getIncludedItems());
        if (req.getDescription() != null) bed.setDescription(req.getDescription());
        Bed saved = bedRepository.save(bed);
        propertySearchCache.evictAllAfterCommit();
        return toBedResponse(saved);
    }

    @Transactional
    public BedDTO.Response updateBedPricing(Long bedId, BedDTO.UpdatePricingRequest req, String userEmail) {
        Bed bed = bedRepository.findById(bedId)
                .orElseThrow(() -> new ResourceNotFoundException("Bed not found"));
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.getRole() != User.Role.ADMIN && !bed.getRoom().getProperty().getLandlord().getEmail().equals(userEmail)) {
            throw new BadRequestException("You can only update rent for your own beds");
        }

        BigDecimal oldRent = bed.getMonthlyRent();
        bed.setMonthlyRent(req.getMonthlyRent());
        if (req.getDepositAmount() != null) {
            bed.setDepositAmount(req.getDepositAmount());
        }
        Bed saved = bedRepository.save(bed);
        propertySearchCache.evictAllAfterCommit();

        auditService.logAction(userEmail, user.getRole().name(),
                "BED_RENT_UPDATED", "Bed", saved.getId(),
                "Rent revised from ₹" + oldRent + " to ₹" + req.getMonthlyRent());

        if (Boolean.TRUE.equals(req.getUpdateActiveLease())) {
            List<Lease> activeLeases = leaseRepository.findByBedIdAndStatusIn(
                    bedId, List.of(Lease.LeaseStatus.ACTIVE, Lease.LeaseStatus.NOTICE_PERIOD));
            for (Lease lease : activeLeases) {
                lease.setMonthlyRent(req.getMonthlyRent());
                if (req.getDepositAmount() != null) {
                    lease.setDepositAmount(req.getDepositAmount());
                }
                leaseRepository.save(lease);
                auditService.notify(lease.getTenant(),
                        "Monthly Rent Revised to ₹" + req.getMonthlyRent(),
                        "Rent for Bed " + saved.getBedNumber() + " at " + saved.getRoom().getProperty().getName()
                                + " has been updated from ₹" + oldRent + " to ₹" + req.getMonthlyRent() + " for upcoming monthly invoices.",
                        Notification.NotificationType.RENT_DUE);
            }
        }
        return toBedResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<BedDTO.Response> getPropertyBeds(Long propertyId) {
        return bedRepository.findByRoomPropertyId(propertyId).stream()
                .map(this::toBedResponse)
                .collect(Collectors.toList());
    }

    public PropertyDTO.Response toResponse(Property property, boolean includeRooms) {
        PropertyDTO.Response response = new PropertyDTO.Response();
        response.setId(property.getId());
        response.setName(property.getName());
        response.setAddressLine(property.getAddressLine());
        response.setCity(property.getCity());
        response.setArea(property.getArea());
        response.setPincode(property.getPincode());
        response.setLandmark(property.getLandmark());
        response.setLatitude(property.getLatitude());
        response.setLongitude(property.getLongitude());
        response.setPropertyType(property.getPropertyType() != null ? property.getPropertyType().name() : "SHARED_FLAT");
        response.setFurnishing(property.getFurnishing() != null ? property.getFurnishing().name() : "FULLY_FURNISHED");
        response.setStatus(property.getStatus().name());
        response.setDescription(property.getDescription());
        response.setAmenities(property.getAmenities());
        response.setHouseRules(property.getHouseRules());
        response.setVerificationNotes(property.getVerificationNotes());
        if (property.getVerifiedAt() != null) response.setVerifiedAt(property.getVerifiedAt().toString());
        if (property.getAgent() != null) response.setVerifiedByAgentName(property.getAgent().getFullName());
        response.setCoverPhotoUrl(property.getCoverPhotoUrl());
        response.setPhotoUrls(property.getPhotoUrls());
        response.setHouseItems(property.getHouseItems());
        response.setHouseFacing(property.getHouseFacing());
        response.setGenderPreference(property.getGenderPreference());
        response.setFoodPolicy(property.getFoodPolicy());
        response.setLandlordId(property.getLandlord().getId());
        response.setLandlordName(property.getLandlord().getFullName());
        response.setTotalBeds(bedRepository.countTotalBedsByProperty(property.getId()));
        response.setAvailableBeds(bedRepository.countAvailableBedsByProperty(property.getId()));
        response.setReservedBeds(bedRepository.countBedsByPropertyAndStatus(property.getId(), Bed.BedStatus.RESERVED));
        response.setOccupiedBeds(bedRepository.countBedsByPropertyAndStatus(property.getId(), Bed.BedStatus.OCCUPIED));
        response.setMinRent(bedRepository.findMinRentByProperty(property.getId()));
        if (property.getCreatedAt() != null) response.setCreatedAt(property.getCreatedAt().toString());

        if (includeRooms) {
            List<Room> rooms = roomRepository.findByPropertyId(property.getId());
            response.setRooms(rooms.stream().map(this::toRoomResponse).collect(Collectors.toList()));
        }
        return response;
    }

    public RoomDTO.Response toRoomResponse(Room room) {
        RoomDTO.Response res = new RoomDTO.Response();
        res.setId(room.getId());
        res.setPropertyId(room.getProperty().getId());
        res.setPropertyName(room.getProperty().getName());
        res.setRoomNumber(room.getRoomNumber());
        res.setTotalBeds(room.getTotalBeds());
        res.setRoomType(room.getRoomType() != null ? room.getRoomType().name() : "SHARED");
        res.setAmenities(room.getAmenities());
        res.setDescription(room.getDescription());
        res.setPhotoUrls(room.getPhotoUrls());
        res.setIncludedItems(room.getIncludedItems());
        res.setBeds(bedRepository.findByRoomId(room.getId()).stream()
                .map(this::toBedResponse)
                .collect(Collectors.toList()));
        return res;
    }

    public BedDTO.Response toBedResponse(Bed bed) {
        BedDTO.Response res = new BedDTO.Response();
        res.setId(bed.getId());
        res.setBedNumber(bed.getBedNumber());
        res.setMonthlyRent(bed.getMonthlyRent());
        res.setDepositAmount(bed.getDepositAmount());
        res.setStatus(bed.getStatus().name());
        res.setRoomId(bed.getRoom().getId());
        res.setRoomNumber(bed.getRoom().getRoomNumber());
        res.setPropertyId(bed.getRoom().getProperty().getId());
        res.setPropertyName(bed.getRoom().getProperty().getName());
        res.setDescription(bed.getDescription());
        res.setPhotoUrl(bed.getPhotoUrl());
        res.setPhotoUrls(bed.getPhotoUrls());
        res.setIncludedItems(bed.getIncludedItems());
        if (bed.getHoldExpiresAt() != null) res.setHoldExpiresAt(bed.getHoldExpiresAt().toString());
        if (bed.getAvailableFrom() != null) res.setAvailableFrom(bed.getAvailableFrom().toString());

        if (bed.getStatus() == Bed.BedStatus.OCCUPIED && bed.getCurrentTenant() != null) {
            User occupant = bed.getCurrentTenant();
            String occ = occupant.getOccupationType() != null ? occupant.getOccupationType().name() : "Resident";
            String prefSummary = preferenceRepository.findByUserId(occupant.getId())
                    .map(p -> p.getFoodPreference() + ", " + p.getSleepSchedule())
                    .orElse("Lifestyle verified");
            res.setOccupantSummary(occ + " • " + prefSummary);
        }
        return res;
    }
}
