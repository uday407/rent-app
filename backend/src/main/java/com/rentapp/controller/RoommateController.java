package com.rentapp.controller;

import com.rentapp.dto.RoommateDTO;
import com.rentapp.entity.ConnectRequest;
import com.rentapp.service.RoommateService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class RoommateController {

    private final RoommateService roommateService;

    @GetMapping("/api/preferences/me")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<RoommateDTO.PreferenceResponse> getMyPreferences(Authentication auth) {
        return ResponseEntity.ok(roommateService.getMyPreferences(auth.getName()));
    }

    @PutMapping("/api/preferences/me")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<RoommateDTO.PreferenceResponse> saveMyPreferences(
            @Valid @RequestBody RoommateDTO.PreferenceRequest request,
            Authentication auth) {
        return ResponseEntity.ok(roommateService.savePreferences(request, auth.getName()));
    }

    @GetMapping("/api/roommates/matches")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<List<RoommateDTO.MatchResponse>> findMatches(Authentication auth) {
        return ResponseEntity.ok(roommateService.findMatches(auth.getName()));
    }

    @PostMapping("/api/roommates/connect")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<RoommateDTO.ConnectResponse> sendConnect(
            @Valid @RequestBody RoommateDTO.ConnectPayload payload,
            Authentication auth) {
        return ResponseEntity.ok(roommateService.sendConnectRequest(payload, auth.getName()));
    }

    @PatchMapping("/api/roommates/connect/{requestId}")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<RoommateDTO.ConnectResponse> respondConnect(
            @PathVariable Long requestId,
            @RequestParam ConnectRequest.RequestStatus status,
            Authentication auth) {
        return ResponseEntity.ok(roommateService.respondToConnect(requestId, status, auth.getName()));
    }

    @GetMapping("/api/roommates/connections")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<List<RoommateDTO.ConnectResponse>> myConnections(Authentication auth) {
        return ResponseEntity.ok(roommateService.getMyConnections(auth.getName()));
    }

    @PostMapping("/api/roommates/chat/{connectRequestId}")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<RoommateDTO.ChatResponse> sendMessage(
            @PathVariable Long connectRequestId,
            @Valid @RequestBody RoommateDTO.ChatPayload payload,
            Authentication auth) {
        return ResponseEntity.ok(roommateService.sendMessage(connectRequestId, payload, auth.getName()));
    }

    @GetMapping("/api/roommates/chat/{connectRequestId}")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<List<RoommateDTO.ChatResponse>> getMessages(
            @PathVariable Long connectRequestId,
            Authentication auth) {
        return ResponseEntity.ok(roommateService.getMessages(connectRequestId, auth.getName()));
    }
}
