package com.rentapp.service;

import com.rentapp.dto.MaintenanceDTO;
import com.rentapp.entity.*;
import com.rentapp.exception.BadRequestException;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class MaintenanceService {

    private final MaintenanceTicketRepository ticketRepository;
    private final UserRepository userRepository;
    private final PropertyRepository propertyRepository;
    private final BedRepository bedRepository;
    private final AuditAndNotificationService auditService;

    @Transactional
    public MaintenanceDTO.Response createTicket(MaintenanceDTO.CreateRequest request, String tenantEmail) {
        User tenant = userRepository.findByEmail(tenantEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Tenant not found"));

        Property property = propertyRepository.findById(request.getPropertyId())
                .orElseThrow(() -> new ResourceNotFoundException("Property not found"));

        MaintenanceTicket ticket = MaintenanceTicket.builder()
                .tenant(tenant)
                .property(property)
                .title(request.getTitle())
                .description(request.getDescription())
                .category(request.getCategory())
                .priority(request.getPriority() != null ? request.getPriority() : MaintenanceTicket.Priority.MEDIUM)
                .photoUrl(request.getPhotoUrl())
                .status(MaintenanceTicket.TicketStatus.OPEN)
                .build();

        if (request.getBedId() != null) {
            Bed bed = bedRepository.findById(request.getBedId()).orElse(null);
            ticket.setBed(bed);
        }

        MaintenanceTicket saved = ticketRepository.save(ticket);
        auditService.notify(property.getLandlord(),
                "New Maintenance Ticket: " + saved.getTitle(),
                tenant.getFullName() + " raised a " + saved.getPriority() + " priority ticket at " + property.getName(),
                Notification.NotificationType.MAINTENANCE);
        auditService.logAction(tenantEmail, tenant.getRole().name(),
                "TICKET_CREATED", "MaintenanceTicket", saved.getId(), saved.getTitle());

        return toResponse(saved);
    }

    @Transactional
    public MaintenanceDTO.Response assignAgent(Long ticketId, Long agentId, String actorEmail) {
        MaintenanceTicket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found"));
        User actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (actor.getRole() == User.Role.LANDLORD && !ticket.getProperty().getLandlord().getEmail().equals(actorEmail)) {
            throw new BadRequestException("You can only assign tickets for your own properties");
        }

        User agent = userRepository.findById(agentId)
                .orElseThrow(() -> new ResourceNotFoundException("Agent not found"));
        if (agent.getRole() != User.Role.FIELD_AGENT) {
            throw new BadRequestException("Assigned user must have FIELD_AGENT role");
        }

        ticket.setAssignedAgent(agent);
        ticket.setStatus(MaintenanceTicket.TicketStatus.IN_PROGRESS);
        MaintenanceTicket saved = ticketRepository.save(ticket);

        auditService.notify(agent,
                "Maintenance Task Assigned",
                "Ticket #" + saved.getId() + " (" + saved.getTitle() + ") at " + saved.getProperty().getName(),
                Notification.NotificationType.MAINTENANCE);
        auditService.notify(saved.getTenant(),
                "Technician Assigned",
                agent.getFullName() + " has been assigned to your ticket: " + saved.getTitle(),
                Notification.NotificationType.MAINTENANCE);
        auditService.logAction(actorEmail, actor.getRole().name(),
                "TICKET_ASSIGNED", "MaintenanceTicket", ticketId, "Assigned to " + agent.getEmail());

        return toResponse(saved);
    }

    @Transactional
    public MaintenanceDTO.Response resolveTicket(Long ticketId, String resolutionNotes, String resolverEmail) {
        MaintenanceTicket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found"));
        User resolver = userRepository.findByEmail(resolverEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        ticket.setStatus(MaintenanceTicket.TicketStatus.RESOLVED);
        ticket.setResolutionNotes(resolutionNotes);
        ticket.setResolvedAt(LocalDateTime.now());
        MaintenanceTicket saved = ticketRepository.save(ticket);

        auditService.notify(saved.getTenant(),
                "Maintenance Ticket Resolved",
                "Ticket '" + saved.getTitle() + "' resolved: " + resolutionNotes,
                Notification.NotificationType.MAINTENANCE);
        auditService.logAction(resolverEmail, resolver.getRole().name(),
                "TICKET_RESOLVED", "MaintenanceTicket", ticketId, resolutionNotes);

        return toResponse(saved);
    }

    @Transactional
    public MaintenanceDTO.Response closeTicket(Long ticketId, String userEmail) {
        MaintenanceTicket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found"));
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (user.getRole() != User.Role.ADMIN && !ticket.getTenant().getEmail().equals(userEmail)) {
            throw new BadRequestException("Only the ticket creator or admin can close the ticket");
        }
        ticket.setStatus(MaintenanceTicket.TicketStatus.CLOSED);
        return toResponse(ticketRepository.save(ticket));
    }

    @Transactional(readOnly = true)
    public List<MaintenanceDTO.Response> getTenantTickets(String email) {
        User tenant = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return ticketRepository.findByTenantOrderByCreatedAtDesc(tenant)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<MaintenanceDTO.Response> getLandlordTickets(String email) {
        User landlord = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return ticketRepository.findByPropertyLandlordOrderByCreatedAtDesc(landlord)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<MaintenanceDTO.Response> getAgentTickets(String email) {
        User agent = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Agent not found"));
        return ticketRepository.findByAssignedAgentOrderByCreatedAtDesc(agent)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<MaintenanceDTO.Response> getPropertyTickets(Long propertyId) {
        return ticketRepository.findByPropertyIdOrderByCreatedAtDesc(propertyId)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<MaintenanceDTO.Response> getAllTickets() {
        return ticketRepository.findAllByOrderByCreatedAtDesc()
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    public MaintenanceDTO.Response toResponse(MaintenanceTicket t) {
        MaintenanceDTO.Response res = new MaintenanceDTO.Response();
        res.setId(t.getId());
        res.setTitle(t.getTitle());
        res.setDescription(t.getDescription());
        res.setCategory(t.getCategory().name());
        res.setPriority(t.getPriority().name());
        res.setStatus(t.getStatus().name());
        res.setTenantId(t.getTenant().getId());
        res.setTenantName(t.getTenant().getFullName());
        res.setPropertyId(t.getProperty().getId());
        res.setPropertyName(t.getProperty().getName());
        if (t.getBed() != null) {
            res.setBedId(t.getBed().getId());
            res.setBedNumber(t.getBed().getBedNumber());
        }
        if (t.getAssignedAgent() != null) {
            res.setAssignedAgentId(t.getAssignedAgent().getId());
            res.setAssignedAgentName(t.getAssignedAgent().getFullName());
            res.setAssignedAgentEmail(t.getAssignedAgent().getEmail());
        }
        res.setPhotoUrl(t.getPhotoUrl());
        res.setResolutionNotes(t.getResolutionNotes());
        if (t.getCreatedAt() != null) res.setCreatedAt(t.getCreatedAt().toString());
        if (t.getResolvedAt() != null) res.setResolvedAt(t.getResolvedAt().toString());
        return res;
    }
}
