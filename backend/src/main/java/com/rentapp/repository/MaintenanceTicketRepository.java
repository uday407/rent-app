package com.rentapp.repository;

import com.rentapp.entity.MaintenanceTicket;
import com.rentapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MaintenanceTicketRepository extends JpaRepository<MaintenanceTicket, Long> {
    List<MaintenanceTicket> findByTenantOrderByCreatedAtDesc(User tenant);
    List<MaintenanceTicket> findByPropertyIdOrderByCreatedAtDesc(Long propertyId);
    List<MaintenanceTicket> findByPropertyLandlordOrderByCreatedAtDesc(User landlord);
    List<MaintenanceTicket> findByAssignedAgentOrderByCreatedAtDesc(User agent);
    List<MaintenanceTicket> findAllByOrderByCreatedAtDesc();
}
