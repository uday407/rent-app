package com.rentapp.repository;

import com.rentapp.entity.Property;
import com.rentapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;

public interface PropertyRepository extends JpaRepository<Property, Long>, JpaSpecificationExecutor<Property> {
    List<Property> findByLandlord(User landlord);
    List<Property> findByStatus(Property.PropertyStatus status);
    List<Property> findByStatusIn(List<Property.PropertyStatus> statuses);
    List<Property> findByAgent(User agent);
}
