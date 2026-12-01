package com.rentapp.controller;

import com.rentapp.dto.BookingDTO;
import com.rentapp.service.BookingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;

    @PostMapping("/hold/{bedId}")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<BookingDTO.Response> holdBed(@PathVariable Long bedId, Authentication auth) {
        return ResponseEntity.ok(bookingService.holdBed(bedId, auth.getName()));
    }

    @PostMapping("/{bookingId}/confirm")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<BookingDTO.Response> confirmBooking(@PathVariable Long bookingId, Authentication auth) {
        return ResponseEntity.ok(bookingService.confirmBooking(bookingId, auth.getName()));
    }

    @PostMapping("/{bookingId}/cancel")
    @PreAuthorize("hasAnyRole('TENANT', 'ADMIN')")
    public ResponseEntity<BookingDTO.Response> cancelBooking(@PathVariable Long bookingId, Authentication auth) {
        return ResponseEntity.ok(bookingService.cancelBooking(bookingId, auth.getName()));
    }

    @PostMapping("/{bookingId}/move-in")
    @PreAuthorize("hasAnyRole('ADMIN', 'FIELD_AGENT', 'LANDLORD')")
    public ResponseEntity<BookingDTO.Response> markMoveIn(@PathVariable Long bookingId, Authentication auth) {
        return ResponseEntity.ok(bookingService.markMoveIn(bookingId, auth.getName()));
    }

    @PostMapping("/{bookingId}/move-out")
    @PreAuthorize("hasAnyRole('ADMIN', 'FIELD_AGENT', 'LANDLORD')")
    public ResponseEntity<BookingDTO.Response> markMoveOut(@PathVariable Long bookingId, Authentication auth) {
        return ResponseEntity.ok(bookingService.markMoveOut(bookingId, auth.getName()));
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<List<BookingDTO.Response>> myBookings(Authentication auth) {
        return ResponseEntity.ok(bookingService.getTenantBookings(auth.getName()));
    }

    @GetMapping("/landlord")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<List<BookingDTO.Response>> landlordBookings(Authentication auth) {
        return ResponseEntity.ok(bookingService.getLandlordBookings(auth.getName()));
    }

    @GetMapping("/all")
    @PreAuthorize("hasAnyRole('ADMIN', 'FIELD_AGENT')")
    public ResponseEntity<List<BookingDTO.Response>> allBookings() {
        return ResponseEntity.ok(bookingService.getAllBookings());
    }
}
