package com.rentapp.controller;

import com.rentapp.dto.AuthDTO;
import com.rentapp.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/profile")
@RequiredArgsConstructor
public class ProfileController {

    private final AuthService authService;

    @GetMapping("/me")
    public ResponseEntity<AuthDTO.UserSummary> getMyProfile(Authentication auth) {
        return ResponseEntity.ok(authService.getProfile(auth.getName()));
    }

    @PutMapping("/me")
    public ResponseEntity<AuthDTO.UserSummary> updateMyProfile(
            @RequestBody AuthDTO.UpdateProfileRequest request,
            Authentication auth) {
        return ResponseEntity.ok(authService.updateProfile(auth.getName(), request));
    }

    @PostMapping("/change-password")
    public ResponseEntity<Map<String, String>> changePassword(
            @Valid @RequestBody AuthDTO.ChangePasswordRequest request,
            Authentication auth) {
        authService.changePassword(auth.getName(), request);
        return ResponseEntity.ok(Map.of("message", "Password updated successfully!"));
    }

    @PostMapping("/change-email")
    public ResponseEntity<AuthDTO.AuthResponse> changeEmail(
            @Valid @RequestBody AuthDTO.ChangeEmailRequest request,
            Authentication auth) {
        return ResponseEntity.ok(authService.changeEmail(auth.getName(), request));
    }
}
