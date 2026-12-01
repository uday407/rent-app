package com.rentapp.controller;

import com.rentapp.dto.AuthDTO;
import com.rentapp.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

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
}
