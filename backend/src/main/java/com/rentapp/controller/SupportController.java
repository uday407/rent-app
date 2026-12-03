package com.rentapp.controller;

import com.rentapp.dto.SupportDTO;
import com.rentapp.service.SupportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/support")
@RequiredArgsConstructor
public class SupportController {

    private final SupportService supportService;

    @GetMapping("/my")
    public ResponseEntity<List<SupportDTO.MessageResponse>> myThread(Authentication auth) {
        return ResponseEntity.ok(supportService.getMyMessages(auth.getName()));
    }

    @PostMapping("/my")
    public ResponseEntity<SupportDTO.MessageResponse> sendMine(
            @Valid @RequestBody SupportDTO.SendRequest req,
            Authentication auth) {
        return ResponseEntity.ok(supportService.sendMyMessage(auth.getName(), req.getMessage()));
    }

    @GetMapping("/threads")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<SupportDTO.ThreadSummary>> allThreads() {
        return ResponseEntity.ok(supportService.getAllThreads());
    }

    @GetMapping("/threads/{userId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<SupportDTO.MessageResponse>> userThread(@PathVariable Long userId) {
        return ResponseEntity.ok(supportService.getUserThreadForAdmin(userId));
    }

    @PostMapping("/threads/{userId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<SupportDTO.MessageResponse> replyToUser(
            @PathVariable Long userId,
            @Valid @RequestBody SupportDTO.SendRequest req,
            Authentication auth) {
        return ResponseEntity.ok(supportService.replyAsAdmin(userId, auth.getName(), req.getMessage()));
    }
}
