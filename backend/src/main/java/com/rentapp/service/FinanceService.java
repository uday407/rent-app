package com.rentapp.service;

import com.rentapp.dto.FinanceDTO;
import com.rentapp.entity.*;
import com.rentapp.exception.BadRequestException;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class FinanceService {

    private final LeaseRepository leaseRepository;
    private final RentPaymentRepository rentPaymentRepository;
    private final BookingRepository bookingRepository;
    private final BedRepository bedRepository;
    private final UserRepository userRepository;
    private final AuditAndNotificationService auditService;
    private final PropertySearchCache propertySearchCache;

    @Transactional(readOnly = true)
    public List<FinanceDTO.LeaseResponse> getTenantLeases(String email) {
        User tenant = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return leaseRepository.findByTenantOrderByCreatedAtDesc(tenant)
                .stream().map(this::toLeaseResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<FinanceDTO.LeaseResponse> getLandlordLeases(String email) {
        User landlord = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return leaseRepository.findByLandlordOrderByCreatedAtDesc(landlord)
                .stream().map(this::toLeaseResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<FinanceDTO.LeaseResponse> getAllLeases() {
        return leaseRepository.findAllByOrderByCreatedAtDesc()
                .stream().map(this::toLeaseResponse).collect(Collectors.toList());
    }

    @Transactional
    public FinanceDTO.LeaseResponse submitNotice(Long leaseId, FinanceDTO.NoticeRequest request, String tenantEmail) {
        Lease lease = leaseRepository.findById(leaseId)
                .orElseThrow(() -> new ResourceNotFoundException("Lease not found"));
        if (!lease.getTenant().getEmail().equals(tenantEmail)) {
            throw new BadRequestException("You can only submit notice for your own lease");
        }
        if (lease.getStatus() != Lease.LeaseStatus.ACTIVE) {
            throw new BadRequestException("Notice can only be submitted on an ACTIVE lease");
        }

        LocalDate moveOutDate = LocalDate.parse(request.getExpectedMoveOutDate());
        if (moveOutDate.isBefore(LocalDate.now())) {
            throw new BadRequestException("Expected move-out date cannot be in the past");
        }

        lease.setStatus(Lease.LeaseStatus.NOTICE_PERIOD);
        lease.setNoticeSubmittedDate(LocalDate.now());
        lease.setExpectedMoveOutDate(moveOutDate);
        Lease saved = leaseRepository.save(lease);

        Booking booking = lease.getBooking();
        booking.setStatus(Booking.BookingStatus.NOTICE);
        bookingRepository.save(booking);

        Bed bed = lease.getBed();
        bed.setAvailableFrom(moveOutDate);
        bedRepository.save(bed);
        propertySearchCache.evictAllAfterCommit();

        auditService.notify(lease.getLandlord(),
                "Notice Period Submitted",
                lease.getTenant().getFullName() + " submitted notice for Bed " + bed.getBedNumber()
                        + " (Expected move-out: " + moveOutDate + ").",
                Notification.NotificationType.BOOKING);
        auditService.logAction(tenantEmail, "TENANT",
                "NOTICE_SUBMITTED", "Lease", leaseId, "Expected move-out: " + moveOutDate);

        return toLeaseResponse(saved);
    }

    @Transactional
    public FinanceDTO.RentPaymentResponse generateRentInvoice(FinanceDTO.GenerateRentRequest request, String actorEmail) {
        Lease lease = leaseRepository.findById(request.getLeaseId())
                .orElseThrow(() -> new ResourceNotFoundException("Lease not found"));
        User actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (actor.getRole() != User.Role.ADMIN && !lease.getLandlord().getEmail().equals(actorEmail)) {
            throw new BadRequestException("Not authorized to generate invoice for this lease");
        }

        RentPayment payment = RentPayment.builder()
                .lease(lease)
                .tenant(lease.getTenant())
                .billingMonth(request.getBillingMonth())
                .amountDue(lease.getMonthlyRent())
                .amountPaid(BigDecimal.ZERO)
                .dueDate(LocalDate.parse(request.getDueDate()))
                .status(RentPayment.PaymentStatus.PENDING)
                .notes("Generated by " + actor.getFullName())
                .build();

        RentPayment saved = rentPaymentRepository.save(payment);
        auditService.notify(lease.getTenant(),
                "Rent Invoice Generated: " + request.getBillingMonth(),
                "Rent due ₹" + lease.getMonthlyRent() + " by " + request.getDueDate(),
                Notification.NotificationType.RENT_DUE);
        return toPaymentResponse(saved);
    }

    @Transactional
    public Map<String, Object> generateBulkRentInvoices(FinanceDTO.GenerateBulkRentRequest request, String actorEmail) {
        User actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        LocalDate parsedDueDate = LocalDate.parse(request.getDueDate());
        String monthLabel = request.getBillingMonth().trim();

        List<Lease> candidateLeases = actor.getRole() == User.Role.ADMIN
                ? leaseRepository.findAllByOrderByCreatedAtDesc()
                : leaseRepository.findByLandlordOrderByCreatedAtDesc(actor);

        List<Lease> activeLeases = candidateLeases.stream()
                .filter(l -> l.getStatus() == Lease.LeaseStatus.ACTIVE || l.getStatus() == Lease.LeaseStatus.NOTICE_PERIOD)
                .collect(Collectors.toList());

        int createdCount = 0;
        int skippedCount = 0;

        for (Lease lease : activeLeases) {
            boolean alreadyExists = rentPaymentRepository.findByLeaseIdOrderByDueDateDesc(lease.getId()).stream()
                    .anyMatch(rp -> rp.getBillingMonth() != null && rp.getBillingMonth().trim().equalsIgnoreCase(monthLabel));
            if (alreadyExists) {
                skippedCount++;
                continue;
            }
            RentPayment rp = RentPayment.builder()
                    .lease(lease)
                    .tenant(lease.getTenant())
                    .billingMonth(monthLabel)
                    .amountDue(lease.getMonthlyRent())
                    .amountPaid(BigDecimal.ZERO)
                    .dueDate(parsedDueDate)
                    .status(RentPayment.PaymentStatus.PENDING)
                    .notes("Bulk invoice generated by " + actor.getFullName())
                    .build();
            rentPaymentRepository.save(rp);
            auditService.notify(lease.getTenant(),
                    "Rent Invoice Generated: " + monthLabel,
                    "Rent due ₹" + lease.getMonthlyRent() + " by " + parsedDueDate,
                    Notification.NotificationType.RENT_DUE);
            createdCount++;
        }

        auditService.logAction(actorEmail, actor.getRole().name(),
                "BULK_RENT_GENERATED", "RentPayment", 0L,
                "Month=" + monthLabel + " | Created=" + createdCount + " | Skipped=" + skippedCount);

        return Map.of(
                "createdCount", createdCount,
                "skippedCount", skippedCount,
                "message", "Generated " + createdCount + " invoice(s) for " + monthLabel + (skippedCount > 0 ? " (" + skippedCount + " already existed)" : "")
        );
    }

    @Transactional
    public FinanceDTO.LeaseResponse reviseLeaseRent(Long leaseId, FinanceDTO.ReviseLeaseRentRequest request, String actorEmail) {
        Lease lease = leaseRepository.findById(leaseId)
                .orElseThrow(() -> new ResourceNotFoundException("Lease not found"));
        User actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (actor.getRole() != User.Role.ADMIN && !lease.getLandlord().getEmail().equals(actorEmail)) {
            throw new BadRequestException("Not authorized to revise rent for this lease");
        }

        BigDecimal oldRent = lease.getMonthlyRent();
        lease.setMonthlyRent(request.getMonthlyRent());
        if (request.getDepositAmount() != null) {
            lease.setDepositAmount(request.getDepositAmount());
        }
        Lease saved = leaseRepository.save(lease);

        Bed bed = lease.getBed();
        if (bed != null) {
            bed.setMonthlyRent(request.getMonthlyRent());
            if (request.getDepositAmount() != null) {
                bed.setDepositAmount(request.getDepositAmount());
            }
            bedRepository.save(bed);
            propertySearchCache.evictAllAfterCommit();
        }

        auditService.notify(lease.getTenant(),
                "Rent Revised to ₹" + request.getMonthlyRent(),
                "Monthly rent for Bed " + lease.getBed().getBedNumber() + " updated from ₹" + oldRent + " to ₹" + request.getMonthlyRent() + ".",
                Notification.NotificationType.RENT_DUE);
        auditService.logAction(actorEmail, actor.getRole().name(),
                "LEASE_RENT_REVISED", "Lease", leaseId, "Rent ₹" + oldRent + " -> ₹" + request.getMonthlyRent());

        return toLeaseResponse(saved);
    }

    @Transactional
    public FinanceDTO.RentPaymentResponse recordPayment(Long paymentId, FinanceDTO.RecordPaymentRequest request, String actorEmail) {
        RentPayment payment = rentPaymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Rent payment record not found"));
        User actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        boolean isOwner = payment.getTenant().getEmail().equals(actorEmail)
                || payment.getLease().getLandlord().getEmail().equals(actorEmail);
        if (actor.getRole() != User.Role.ADMIN && !isOwner) {
            throw new BadRequestException("Not authorized to record payment on this record");
        }

        BigDecimal currentPaid = payment.getAmountPaid() != null ? payment.getAmountPaid() : BigDecimal.ZERO;
        BigDecimal newTotalPaid = currentPaid.add(request.getAmountPaid());
        if (newTotalPaid.compareTo(payment.getAmountDue()) > 0) {
            newTotalPaid = payment.getAmountDue();
        }

        payment.setAmountPaid(newTotalPaid);
        payment.setPaidDate(LocalDate.now());
        payment.setPaymentMethod(request.getPaymentMethod() != null ? request.getPaymentMethod() : "UPI");
        payment.setTransactionId(request.getTransactionId());
        payment.setNotes(request.getNotes());

        if (newTotalPaid.compareTo(payment.getAmountDue()) >= 0) {
            payment.setStatus(RentPayment.PaymentStatus.PAID);
        } else {
            payment.setStatus(RentPayment.PaymentStatus.PARTIAL);
        }

        RentPayment saved = rentPaymentRepository.save(payment);
        auditService.notify(payment.getLease().getLandlord(),
                "Rent Payment Recorded",
                payment.getTenant().getFullName() + " paid ₹" + request.getAmountPaid()
                        + " for " + payment.getBillingMonth() + " (" + saved.getStatus() + ")",
                Notification.NotificationType.RENT_DUE);
        auditService.logAction(actorEmail, actor.getRole().name(),
                "RENT_PAYMENT_RECORDED", "RentPayment", paymentId,
                "Paid ₹" + request.getAmountPaid() + " | Status: " + saved.getStatus());

        return toPaymentResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<FinanceDTO.RentPaymentResponse> getTenantPayments(String email) {
        User tenant = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return rentPaymentRepository.findByTenantOrderByDueDateDesc(tenant)
                .stream().map(this::toPaymentResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<FinanceDTO.RentPaymentResponse> getLandlordPayments(String email) {
        User landlord = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return rentPaymentRepository.findByLeaseLandlordOrderByDueDateDesc(landlord)
                .stream().map(this::toPaymentResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<FinanceDTO.RentPaymentResponse> getAllPayments() {
        return rentPaymentRepository.findAllByOrderByDueDateDesc()
                .stream().map(this::toPaymentResponse).collect(Collectors.toList());
    }

    public FinanceDTO.LeaseResponse toLeaseResponse(Lease l) {
        FinanceDTO.LeaseResponse res = new FinanceDTO.LeaseResponse();
        res.setId(l.getId());
        res.setBookingId(l.getBooking().getId());
        res.setTenantId(l.getTenant().getId());
        res.setTenantName(l.getTenant().getFullName());
        res.setTenantEmail(l.getTenant().getEmail());
        res.setLandlordId(l.getLandlord().getId());
        res.setLandlordName(l.getLandlord().getFullName());
        res.setBedId(l.getBed().getId());
        res.setBedNumber(l.getBed().getBedNumber());
        res.setRoomNumber(l.getBed().getRoom().getRoomNumber());
        res.setPropertyId(l.getBed().getRoom().getProperty().getId());
        res.setPropertyName(l.getBed().getRoom().getProperty().getName());
        res.setMonthlyRent(l.getMonthlyRent());
        res.setDepositAmount(l.getDepositAmount());
        res.setStartDate(l.getStartDate().toString());
        if (l.getEndDate() != null) res.setEndDate(l.getEndDate().toString());
        res.setNoticePeriodDays(l.getNoticePeriodDays());
        res.setStatus(l.getStatus().name());
        if (l.getNoticeSubmittedDate() != null) res.setNoticeSubmittedDate(l.getNoticeSubmittedDate().toString());
        if (l.getExpectedMoveOutDate() != null) res.setExpectedMoveOutDate(l.getExpectedMoveOutDate().toString());
        res.setPayments(rentPaymentRepository.findByLeaseIdOrderByDueDateDesc(l.getId())
                .stream().map(this::toPaymentResponse).collect(Collectors.toList()));
        return res;
    }

    public FinanceDTO.RentPaymentResponse toPaymentResponse(RentPayment p) {
        FinanceDTO.RentPaymentResponse res = new FinanceDTO.RentPaymentResponse();
        res.setId(p.getId());
        res.setLeaseId(p.getLease().getId());
        res.setTenantId(p.getTenant().getId());
        res.setTenantName(p.getTenant().getFullName());
        res.setPropertyName(p.getLease().getBed().getRoom().getProperty().getName());
        res.setBedNumber(p.getLease().getBed().getBedNumber());
        res.setBillingMonth(p.getBillingMonth());
        res.setAmountDue(p.getAmountDue());
        BigDecimal paid = p.getAmountPaid() != null ? p.getAmountPaid() : BigDecimal.ZERO;
        res.setAmountPaid(paid);
        res.setPendingAmount(p.getAmountDue().subtract(paid).max(BigDecimal.ZERO));
        res.setDueDate(p.getDueDate().toString());
        if (p.getPaidDate() != null) res.setPaidDate(p.getPaidDate().toString());
        res.setStatus(p.getStatus().name());
        res.setPaymentMethod(p.getPaymentMethod());
        res.setTransactionId(p.getTransactionId());
        res.setNotes(p.getNotes());
        long overdueDays = 0;
        if (p.getStatus() != RentPayment.PaymentStatus.PAID && p.getDueDate() != null && LocalDate.now().isAfter(p.getDueDate())) {
            overdueDays = ChronoUnit.DAYS.between(p.getDueDate(), LocalDate.now());
        }
        long unpaidForLease = rentPaymentRepository.findByLeaseIdOrderByDueDateDesc(p.getLease().getId()).stream()
                .filter(rp -> rp.getStatus() != RentPayment.PaymentStatus.PAID)
                .count();
        res.setOverdueDays(overdueDays);
        res.setLeaseUnpaidCount(unpaidForLease);
        return res;
    }
}
