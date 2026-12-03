package com.rentapp.controller;

import com.rentapp.dto.BedDTO;
import com.rentapp.dto.RoomDTO;
import com.rentapp.service.PropertyService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class RoomBedController {

    private final PropertyService propertyService;

    @PostMapping("/api/rooms/create")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<RoomDTO.Response> createRoom(
            @Valid @RequestBody RoomDTO.CreateRequest request,
            Authentication auth) {
        return ResponseEntity.ok(propertyService.createRoom(request, auth.getName()));
    }

    @PostMapping("/api/beds/create")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<BedDTO.Response> createBed(
            @Valid @RequestBody BedDTO.CreateRequest request,
            Authentication auth) {
        return ResponseEntity.ok(propertyService.createBed(request, auth.getName()));
    }

    @PatchMapping("/api/rooms/{roomId}/media-items")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<RoomDTO.Response> updateRoomMediaItems(
            @PathVariable Long roomId,
            @RequestBody RoomDTO.UpdateMediaItemsRequest request,
            Authentication auth) {
        return ResponseEntity.ok(propertyService.updateRoomMediaAndItems(roomId, request, auth.getName()));
    }

    @PatchMapping("/api/beds/{bedId}/media-items")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<BedDTO.Response> updateBedMediaItems(
            @PathVariable Long bedId,
            @RequestBody BedDTO.UpdateMediaItemsRequest request,
            Authentication auth) {
        return ResponseEntity.ok(propertyService.updateBedMediaAndItems(bedId, request, auth.getName()));
    }

    @PatchMapping("/api/beds/{bedId}/pricing")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<BedDTO.Response> updateBedPricing(
            @PathVariable Long bedId,
            @Valid @RequestBody BedDTO.UpdatePricingRequest request,
            Authentication auth) {
        return ResponseEntity.ok(propertyService.updateBedPricing(bedId, request, auth.getName()));
    }
}
