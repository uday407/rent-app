package com.rentapp.controller;

import com.rentapp.dto.BedDTO;
import com.rentapp.dto.PropertyDTO;
import com.rentapp.entity.Property;
import com.rentapp.service.PropertyService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/properties")
@RequiredArgsConstructor
public class PropertyController {

    private final PropertyService propertyService;

    @GetMapping("/search")
    public ResponseEntity<List<PropertyDTO.Response>> searchProperties(
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String area,
            @RequestParam(required = false) BigDecimal maxRent,
            @RequestParam(required = false) Property.FurnishingType furnishing,
            @RequestParam(required = false) Property.PropertyType propertyType,
            @RequestParam(required = false) Boolean availableOnly,
            @RequestParam(required = false) String houseFacing,
            @RequestParam(required = false) String genderPreference) {
        return ResponseEntity.ok(propertyService.searchProperties(city, area, maxRent, furnishing, propertyType, availableOnly, houseFacing, genderPreference));
    }

    @GetMapping("/{id:[0-9]+}")
    public ResponseEntity<PropertyDTO.Response> getProperty(@PathVariable Long id) {
        return ResponseEntity.ok(propertyService.getPropertyDetails(id));
    }

    @GetMapping("/{id:[0-9]+}/beds")
    public ResponseEntity<List<BedDTO.Response>> getPropertyBeds(@PathVariable Long id) {
        return ResponseEntity.ok(propertyService.getPropertyBeds(id));
    }

    @PostMapping("/create")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<PropertyDTO.Response> createProperty(
            @Valid @RequestBody PropertyDTO.CreateRequest request,
            Authentication auth) {
        return ResponseEntity.ok(propertyService.createProperty(request, auth.getName()));
    }

    @GetMapping("/my-properties")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<List<PropertyDTO.Response>> myProperties(Authentication auth) {
        return ResponseEntity.ok(propertyService.getLandlordProperties(auth.getName()));
    }

    @GetMapping("/verification-queue")
    @PreAuthorize("hasAnyRole('FIELD_AGENT', 'ADMIN')")
    public ResponseEntity<List<PropertyDTO.Response>> getVerificationQueue() {
        return ResponseEntity.ok(propertyService.getPropertiesForVerification());
    }

    @PostMapping("/{id:[0-9]+}/verify")
    @PreAuthorize("hasAnyRole('FIELD_AGENT', 'ADMIN')")
    public ResponseEntity<PropertyDTO.Response> verifyProperty(
            @PathVariable Long id,
            @Valid @RequestBody PropertyDTO.VerificationRequest request,
            Authentication auth) {
        return ResponseEntity.ok(propertyService.verifyProperty(id, request, auth.getName()));
    }

    @GetMapping("/pending")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<PropertyDTO.Response>> getPendingProperties() {
        return ResponseEntity.ok(propertyService.getPropertiesForVerification());
    }

    @GetMapping("/all")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<PropertyDTO.Response>> getAllProperties() {
        return ResponseEntity.ok(propertyService.getAllPropertiesAdmin());
    }

    @PatchMapping("/{id:[0-9]+}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PropertyDTO.Response> updateStatus(
            @PathVariable Long id,
            @RequestParam Property.PropertyStatus status,
            Authentication auth) {
        return ResponseEntity.ok(propertyService.updatePropertyStatus(id, status, auth.getName()));
    }

    @PatchMapping("/{id:[0-9]+}/media-items")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<PropertyDTO.Response> updatePropertyMediaAndItems(
            @PathVariable Long id,
            @RequestBody PropertyDTO.MediaItemsUpdateRequest request,
            Authentication auth) {
        return ResponseEntity.ok(propertyService.updatePropertyMediaAndItems(id, request, auth.getName()));
    }

    @PatchMapping("/{id:[0-9]+}/toggle-active")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<PropertyDTO.Response> toggleListingActive(
            @PathVariable Long id,
            @RequestParam boolean active,
            Authentication auth) {
        return ResponseEntity.ok(propertyService.toggleLandlordListingActive(id, active, auth.getName()));
    }

    @DeleteMapping("/{id:[0-9]+}")
    @PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
    public ResponseEntity<java.util.Map<String, String>> deleteProperty(
            @PathVariable Long id,
            Authentication auth) {
        propertyService.deleteProperty(id, auth.getName());
        return ResponseEntity.ok(java.util.Map.of("message", "Property permanently removed"));
    }
}
