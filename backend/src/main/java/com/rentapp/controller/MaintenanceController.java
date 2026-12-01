package com.rentapp.controller;

import com.rentapp.dto.MaintenanceDTO;
import com.rentapp.service.MaintenanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/maintenance")
@RequiredArgsConstructor
public class MaintenanceController {

    private final MaintenanceService maintenanceService;

    @PostMapping("/create")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<MaintenanceDTO.Response> createTicket(
            @Valid @RequestBody MaintenanceDTO.CreateRequest request,
            Authentication auth) {
        return ResponseEntity.ok(maintenanceService.createTicket(request, auth.getName()));
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<List<MaintenanceDTO.Response>> myTickets(Authentication auth) {
        return ResponseEntity.ok(maintenanceService.getTenantTickets(auth.getName()));
    }

    @GetMapping("/landlord")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<List<MaintenanceDTO.Response>> landlordTickets(Authentication auth) {
        return ResponseEntity.ok(maintenanceService.getLandlordTickets(auth.getName()));
    }

    @GetMapping("/assigned")
    @PreAuthorize("hasAnyRole('FIELD_AGENT', 'ADMIN')")
    public ResponseEntity<List<MaintenanceDTO.Response>> assignedTickets(Authentication auth) {
        return ResponseEntity.ok(maintenanceService.getAgentTickets(auth.getName()));
    }

    @PatchMapping("/{ticketId}/assign/{agentId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'LANDLORD')")
    public ResponseEntity<MaintenanceDTO.Response> assignAgent(
            @PathVariable Long ticketId,
            @PathVariable Long agentId,
            Authentication auth) {
        return ResponseEntity.ok(maintenanceService.assignAgent(ticketId, agentId, auth.getName()));
    }

    @PatchMapping("/{ticketId}/resolve")
    @PreAuthorize("hasAnyRole('ADMIN', 'FIELD_AGENT')")
    public ResponseEntity<MaintenanceDTO.Response> resolveTicket(
            @PathVariable Long ticketId,
            @RequestParam String resolutionNotes,
            Authentication auth) {
        return ResponseEntity.ok(maintenanceService.resolveTicket(ticketId, resolutionNotes, auth.getName()));
    }

    @PatchMapping("/{ticketId}/close")
    @PreAuthorize("hasAnyRole('TENANT', 'ADMIN')")
    public ResponseEntity<MaintenanceDTO.Response> closeTicket(
            @PathVariable Long ticketId,
            Authentication auth) {
        return ResponseEntity.ok(maintenanceService.closeTicket(ticketId, auth.getName()));
    }

    @GetMapping("/property/{propertyId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'LANDLORD', 'FIELD_AGENT')")
    public ResponseEntity<List<MaintenanceDTO.Response>> propertyTickets(@PathVariable Long propertyId) {
        return ResponseEntity.ok(maintenanceService.getPropertyTickets(propertyId));
    }

    @GetMapping("/all")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<MaintenanceDTO.Response>> allTickets() {
        return ResponseEntity.ok(maintenanceService.getAllTickets());
    }
}
