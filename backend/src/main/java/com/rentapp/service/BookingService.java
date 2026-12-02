package com.rentapp.service;

import com.rentapp.dto.BookingDTO;
import com.rentapp.entity.*;
import com.rentapp.exception.BadRequestException;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class BookingService {

    private final BedRepository bedRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final LeaseRepository leaseRepository;
    private final RentPaymentRepository rentPaymentRepository;
    private final AuditAndNotificationService auditService;
    private final PropertySearchCache propertySearchCache;

    private static final int HOLD_MINUTES = 15;

    /**
     * Hold a bed for 15 minutes using pessimistic database write lock to prevent double booking.
     */
    @Transactional
    public BookingDTO.Response holdBed(Long bedId, String tenantEmail) {
        Bed bed = bedRepository.findByIdWithLock(bedId)
                .orElseThrow(() -> new ResourceNotFoundException("Bed not found: " + bedId));

        if (bed.getRoom().getProperty().getStatus() != Property.PropertyStatus.APPROVED) {
            throw new BadRequestException("Property is not approved for booking yet.");
        }

        // Expire stale hold immediately if past expiry timestamp
        if (bed.getStatus() == Bed.BedStatus.RESERVED && bed.getHoldExpiresAt() != null
                && LocalDateTime.now().isAfter(bed.getHoldExpiresAt())) {
            List<Booking> stale = bookingRepository.findExpiredHolds(LocalDateTime.now());
            stale.forEach(this::expireBooking);
            bed = bedRepository.findByIdWithLock(bedId)
                    .orElseThrow(() -> new ResourceNotFoundException("Bed not found: " + bedId));
        }

        if (bed.getStatus() != Bed.BedStatus.AVAILABLE) {
            throw new BadRequestException("Bed is not available. Current status: " + bed.getStatus());
        }

        User tenant = userRepository.findByEmail(tenantEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        LocalDateTime holdExpiry = LocalDateTime.now().plusMinutes(HOLD_MINUTES);

        bed.setStatus(Bed.BedStatus.RESERVED);
        bed.setHoldExpiresAt(holdExpiry);
        bedRepository.save(bed);
        propertySearchCache.evictAllAfterCommit();

        Booking booking = Booking.builder()
                .tenant(tenant)
                .bed(bed)
                .status(Booking.BookingStatus.HOLD)
                .holdExpiresAt(holdExpiry)
                .build();

        Booking saved = bookingRepository.save(booking);
        auditService.notify(tenant,
                "Bed Held for 15 Minutes",
                "Bed " + bed.getBedNumber() + " at " + bed.getRoom().getProperty().getName()
                        + " is held until " + holdExpiry.toLocalTime().withNano(0) + ". Confirm before expiry.",
                Notification.NotificationType.BOOKING);
        auditService.logAction(tenantEmail, tenant.getRole().name(),
                "BED_HELD", "Booking", saved.getId(), "Held bed " + bedId + " until " + holdExpiry);

        return toResponse(saved);
    }

    /**
     * Confirm a booking (backend verifies hold hasn't expired!)
     */
    @Transactional(noRollbackFor = BadRequestException.class)
    public BookingDTO.Response confirmBooking(Long bookingId, String tenantEmail) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found: " + bookingId));

        if (!booking.getTenant().getEmail().equals(tenantEmail)) {
            throw new BadRequestException("You are not authorized to confirm this booking");
        }
        if (booking.getStatus() != Booking.BookingStatus.HOLD) {
            throw new BadRequestException("Booking is not in HOLD status. Current status: " + booking.getStatus());
        }
        if (LocalDateTime.now().isAfter(booking.getHoldExpiresAt())) {
            expireBooking(booking);
            throw new BadRequestException("Booking hold has expired. Please select a bed again.");
        }

        booking.setStatus(Booking.BookingStatus.CONFIRMED);
        booking.setConfirmedAt(LocalDateTime.now());
        Booking saved = bookingRepository.save(booking);

        Property property = saved.getBed().getRoom().getProperty();
        auditService.notify(property.getLandlord(),
                "New Confirmed Bed Booking",
                booking.getTenant().getFullName() + " confirmed bed " + saved.getBed().getBedNumber()
                        + " at " + property.getName() + ".",
                Notification.NotificationType.BOOKING);
        auditService.notify(booking.getTenant(),
                "Booking Confirmed!",
                "Your booking #" + saved.getId() + " at " + property.getName() + " is confirmed. Awaiting move-in.",
                Notification.NotificationType.BOOKING);
        auditService.logAction(tenantEmail, "TENANT",
                "BOOKING_CONFIRMED", "Booking", saved.getId(), "Confirmed bed " + saved.getBed().getBedNumber());

        return toResponse(saved);
    }

    @Transactional
    public BookingDTO.Response cancelBooking(Long bookingId, String userEmail) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
        User actor = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (actor.getRole() != User.Role.ADMIN && !booking.getTenant().getEmail().equals(userEmail)) {
            throw new BadRequestException("Not authorized to cancel this booking");
        }
        if (booking.getStatus() != Booking.BookingStatus.HOLD && booking.getStatus() != Booking.BookingStatus.CONFIRMED) {
            throw new BadRequestException("Only HOLD or CONFIRMED bookings can be cancelled");
        }

        booking.setStatus(Booking.BookingStatus.CANCELLED);
        Bed bed = booking.getBed();
        bed.setStatus(Bed.BedStatus.AVAILABLE);
        bed.setHoldExpiresAt(null);
        bedRepository.save(bed);
        propertySearchCache.evictAllAfterCommit();
        Booking saved = bookingRepository.save(booking);

        auditService.logAction(userEmail, actor.getRole().name(),
                "BOOKING_CANCELLED", "Booking", bookingId, "Cancelled booking, bed returned to AVAILABLE");
        return toResponse(saved);
    }

    /**
     * Mark move-in complete -> Bed becomes OCCUPIED, auto-creates Lease + initial RentPayment.
     */
    @Transactional
    public BookingDTO.Response markMoveIn(Long bookingId, String actorEmail) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
        User actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (booking.getStatus() != Booking.BookingStatus.CONFIRMED) {
            throw new BadRequestException("Booking must be CONFIRMED before move-in");
        }

        Bed bed = booking.getBed();
        Property property = bed.getRoom().getProperty();

        if (actor.getRole() == User.Role.LANDLORD && !property.getLandlord().getEmail().equals(actorEmail)) {
            throw new BadRequestException("You can only mark move-in for your own properties");
        }

        bed.setStatus(Bed.BedStatus.OCCUPIED);
        bed.setCurrentTenant(booking.getTenant());
        bed.setHoldExpiresAt(null);
        bed.setAvailableFrom(null);
        bedRepository.save(bed);
        propertySearchCache.evictAllAfterCommit();

        booking.setStatus(Booking.BookingStatus.ACTIVE);
        booking.setMoveInDate(LocalDateTime.now());
        Booking saved = bookingRepository.save(booking);

        // Auto-create Lease & first month RentPayment
        Lease lease = Lease.builder()
                .booking(saved)
                .tenant(saved.getTenant())
                .landlord(property.getLandlord())
                .bed(bed)
                .monthlyRent(bed.getMonthlyRent())
                .depositAmount(bed.getDepositAmount() != null ? bed.getDepositAmount() : bed.getMonthlyRent())
                .startDate(LocalDate.now())
                .noticePeriodDays(30)
                .status(Lease.LeaseStatus.ACTIVE)
                .build();
        Lease savedLease = leaseRepository.save(lease);

        String billingMonth = LocalDate.now().format(DateTimeFormatter.ofPattern("MMMM yyyy"));
        RentPayment firstPayment = RentPayment.builder()
                .lease(savedLease)
                .tenant(saved.getTenant())
                .billingMonth(billingMonth)
                .amountDue(bed.getMonthlyRent())
                .amountPaid(BigDecimal.ZERO)
                .dueDate(LocalDate.now().plusDays(5))
                .status(RentPayment.PaymentStatus.PENDING)
                .notes("Initial monthly rent generated on move-in")
                .build();
        rentPaymentRepository.save(firstPayment);

        auditService.notify(saved.getTenant(),
                "Move-In Completed!",
                "Welcome to " + property.getName() + " (Bed " + bed.getBedNumber() + "). Your lease is now ACTIVE.",
                Notification.NotificationType.BOOKING);
        auditService.notify(property.getLandlord(),
                "Tenant Moved In",
                saved.getTenant().getFullName() + " moved into Bed " + bed.getBedNumber() + " at " + property.getName(),
                Notification.NotificationType.BOOKING);
        auditService.logAction(actorEmail, actor.getRole().name(),
                "MOVE_IN_COMPLETED", "Booking", bookingId, "Lease #" + savedLease.getId() + " created");

        return toResponse(saved);
    }

    /**
     * Mark move-out complete -> Booking COMPLETED, Lease COMPLETED, Bed returns to AVAILABLE.
     */
    @Transactional
    public BookingDTO.Response markMoveOut(Long bookingId, String actorEmail) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
        User actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (booking.getStatus() != Booking.BookingStatus.ACTIVE && booking.getStatus() != Booking.BookingStatus.NOTICE) {
            throw new BadRequestException("Booking must be ACTIVE or NOTICE before move-out");
        }

        Bed bed = booking.getBed();
        Property property = bed.getRoom().getProperty();

        if (actor.getRole() == User.Role.LANDLORD && !property.getLandlord().getEmail().equals(actorEmail)) {
            throw new BadRequestException("Not authorized for this property");
        }

        booking.setStatus(Booking.BookingStatus.COMPLETED);
        booking.setMoveOutDate(LocalDateTime.now());
        Booking saved = bookingRepository.save(booking);

        bed.setStatus(Bed.BedStatus.AVAILABLE);
        bed.setCurrentTenant(null);
        bed.setAvailableFrom(null);
        bedRepository.save(bed);
        propertySearchCache.evictAllAfterCommit();

        leaseRepository.findByBookingId(bookingId).ifPresent(lease -> {
            lease.setStatus(Lease.LeaseStatus.COMPLETED);
            lease.setEndDate(LocalDate.now());
            leaseRepository.save(lease);
        });

        auditService.notify(booking.getTenant(),
                "Move-Out Completed",
                "Move-out processed for " + property.getName() + ". Check audit photos & deposit settlement.",
                Notification.NotificationType.BOOKING);
        auditService.logAction(actorEmail, actor.getRole().name(),
                "MOVE_OUT_COMPLETED", "Booking", bookingId, "Bed " + bed.getBedNumber() + " now AVAILABLE");

        return toResponse(saved);
    }

    @Scheduled(fixedRate = 30000)
    @Transactional
    public void expireOldHolds() {
        List<Booking> expiredBookings = bookingRepository.findExpiredHolds(LocalDateTime.now());
        for (Booking booking : expiredBookings) {
            expireBooking(booking);
        }
        if (!expiredBookings.isEmpty()) {
            log.info("Expired {} booking holds", expiredBookings.size());
        }
    }

    private void expireBooking(Booking booking) {
        booking.setStatus(Booking.BookingStatus.EXPIRED);
        bookingRepository.save(booking);

        Bed bed = booking.getBed();
        bed.setStatus(Bed.BedStatus.AVAILABLE);
        bed.setHoldExpiresAt(null);
        bedRepository.save(bed);
        propertySearchCache.evictAllAfterCommit();

        auditService.notify(booking.getTenant(),
                "Booking Hold Expired",
                "Your 15-minute hold on Bed " + bed.getBedNumber() + " expired and the bed is available again.",
                Notification.NotificationType.BOOKING);
    }

    @Transactional(readOnly = true)
    public List<BookingDTO.Response> getTenantBookings(String email) {
        User tenant = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return bookingRepository.findByTenantOrderByCreatedAtDesc(tenant)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<BookingDTO.Response> getLandlordBookings(String email) {
        User landlord = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return bookingRepository.findByBedRoomPropertyLandlordOrderByCreatedAtDesc(landlord)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<BookingDTO.Response> getAllBookings() {
        return bookingRepository.findAllByOrderByCreatedAtDesc()
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    public BookingDTO.Response toResponse(Booking b) {
        BookingDTO.Response res = new BookingDTO.Response();
        res.setId(b.getId());
        res.setStatus(b.getStatus().name());
        if (b.getHoldExpiresAt() != null) res.setHoldExpiresAt(b.getHoldExpiresAt().toString());
        if (b.getConfirmedAt() != null) res.setConfirmedAt(b.getConfirmedAt().toString());
        if (b.getMoveInDate() != null) res.setMoveInDate(b.getMoveInDate().toString());
        if (b.getMoveOutDate() != null) res.setMoveOutDate(b.getMoveOutDate().toString());
        res.setNotes(b.getNotes());
        if (b.getCreatedAt() != null) res.setCreatedAt(b.getCreatedAt().toString());

        res.setTenantId(b.getTenant().getId());
        res.setTenantName(b.getTenant().getFullName());
        res.setTenantEmail(b.getTenant().getEmail());

        Bed bed = b.getBed();
        res.setBedId(bed.getId());
        res.setBedNumber(bed.getBedNumber());
        res.setMonthlyRent(bed.getMonthlyRent());
        res.setDepositAmount(bed.getDepositAmount());
        res.setDepositPaid(Boolean.TRUE.equals(b.getDepositPaid()));
        res.setDepositTransactionId(b.getDepositTransactionId());
        res.setBedStatus(bed.getStatus().name());

        Room room = bed.getRoom();
        res.setRoomId(room.getId());
        res.setRoomNumber(room.getRoomNumber());

        Property prop = room.getProperty();
        res.setPropertyId(prop.getId());
        res.setPropertyName(prop.getName());
        res.setPropertyArea(prop.getArea());
        res.setPropertyCity(prop.getCity());
        return res;
    }
}
