package com.rentapp.repository;

import com.rentapp.entity.Property;
import com.rentapp.entity.Room;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RoomRepository extends JpaRepository<Room, Long> {
    List<Room> findByProperty(Property property);
    List<Room> findByPropertyId(Long propertyId);
}
