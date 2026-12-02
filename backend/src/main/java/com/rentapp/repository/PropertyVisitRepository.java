package com.rentapp.repository;

import com.rentapp.entity.PropertyVisit;
import com.rentapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PropertyVisitRepository extends JpaRepository<PropertyVisit, Long> {
    List<PropertyVisit> findByTenantOrderByCreatedAtDesc(User tenant);
    List<PropertyVisit> findByPropertyLandlordOrderByCreatedAtDesc(User landlord);
    List<PropertyVisit> findByPropertyId(Long propertyId);
    List<PropertyVisit> findAllByOrderByCreatedAtDesc();
}
