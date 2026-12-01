package com.rentapp.service;

import com.rentapp.dto.AuthDTO;
import com.rentapp.entity.User;
import com.rentapp.entity.UserPreference;
import com.rentapp.exception.BadRequestException;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.UserPreferenceRepository;
import com.rentapp.repository.UserRepository;
import com.rentapp.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final AuditAndNotificationService auditService;

    @Transactional
    public AuthDTO.AuthResponse register(AuthDTO.RegisterRequest request) {
        if (request.getRole() == User.Role.ADMIN) {
            throw new BadRequestException("Public registration for ADMIN role is disabled for security.");
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new BadRequestException("Email already registered: " + normalizedEmail);
        }

        String resolvedArea = trimOrNull(request.getPreferredLocation()) != null
                ? trimOrNull(request.getPreferredLocation())
                : trimOrNull(request.getArea());
        String resolvedCity = trimOrNull(request.getCity());

        boolean hasCustomProfile = resolvedCity != null || resolvedArea != null || trimOrNull(request.getBio()) != null
                || trimOrNull(request.getUpiId()) != null || trimOrNull(request.getServiceAreas()) != null;

        String aadhaarLast4 = trimOrNull(request.getAadhaarLast4());
        String aadhaarDocUrl = trimOrNull(request.getAadhaarDocUrl());
        User.AadhaarStatus initialAadhaarStatus = (aadhaarLast4 != null || aadhaarDocUrl != null)
                ? User.AadhaarStatus.SUBMITTED
                : User.AadhaarStatus.UNVERIFIED;

        User user = User.builder()
                .fullName(request.getFullName().trim())
                .email(normalizedEmail)
                .password(passwordEncoder.encode(request.getPassword()))
                .role(request.getRole())
                .phone(trimOrNull(request.getPhone()))
                .occupationType(request.getOccupationType() != null
                        ? request.getOccupationType()
                        : User.OccupationType.WORKING_PROFESSIONAL)
                .preferredLocation(resolvedArea)
                .city(resolvedCity)
                .area(resolvedArea)
                .gender(trimOrNull(request.getGender()))
                .bio(trimOrNull(request.getBio()))
                .profilePhoto(trimOrNull(request.getProfilePhoto()))
                .emergencyContactName(trimOrNull(request.getEmergencyContactName()))
                .emergencyContactPhone(trimOrNull(request.getEmergencyContactPhone()))
                .businessName(trimOrNull(request.getBusinessName()))
                .upiId(trimOrNull(request.getUpiId()))
                .kycIdType(trimOrNull(request.getKycIdType()))
                .kycIdLast4(trimOrNull(request.getKycIdLast4()))
                .serviceAreas(trimOrNull(request.getServiceAreas()))
                .aadhaarLast4(aadhaarLast4)
                .aadhaarDocUrl(aadhaarDocUrl)
                .aadhaarStatus(initialAadhaarStatus)
                .languagesSpoken(trimOrNull(request.getLanguagesSpoken()))
                .homeState(trimOrNull(request.getHomeState()))
                .profileCompleted(hasCustomProfile)
                .status(User.UserStatus.ACTIVE)
                .build();

        User savedUser = userRepository.save(user);

        if (savedUser.getRole() == User.Role.TENANT) {
            boolean hasAnyPref = request.getBudgetMin() != null || request.getBudgetMax() != null
                    || resolvedCity != null || resolvedArea != null
                    || request.getFoodPreference() != null || request.getSleepSchedule() != null
                    || request.getCleanlinessLevel() != null || trimOrNull(request.getWorkTiming()) != null
                    || trimOrNull(request.getLanguagesSpoken()) != null || trimOrNull(request.getHomeState()) != null
                    || trimOrNull(request.getRoommateRegionPreference()) != null || trimOrNull(request.getPreferredFacing()) != null;
            if (hasAnyPref) {
                UserPreference pref = UserPreference.builder()
                        .user(savedUser)
                        .budgetMin(request.getBudgetMin())
                        .budgetMax(request.getBudgetMax())
                        .preferredCity(resolvedCity)
                        .preferredArea(resolvedArea)
                        .occupationType(savedUser.getOccupationType())
                        .workTiming(trimOrNull(request.getWorkTiming()))
                        .foodPreference(request.getFoodPreference() != null
                                ? request.getFoodPreference() : UserPreference.FoodPreference.NO_PREFERENCE)
                        .sleepSchedule(request.getSleepSchedule() != null
                                ? request.getSleepSchedule() : UserPreference.SleepSchedule.NO_PREFERENCE)
                        .workFromHome(Boolean.TRUE.equals(request.getWorkFromHome()))
                        .smoker(Boolean.TRUE.equals(request.getSmoker()))
                        .cleanlinessLevel(request.getCleanlinessLevel() != null
                                ? request.getCleanlinessLevel() : UserPreference.CleanlinessLevel.MODERATE)
                        .otherPreferences(trimOrNull(request.getOtherPreferences()))
                        .languagesSpoken(trimOrNull(request.getLanguagesSpoken()))
                        .homeState(trimOrNull(request.getHomeState()))
                        .roommateRegionPreference(trimOrNull(request.getRoommateRegionPreference()) != null
                                ? trimOrNull(request.getRoommateRegionPreference()) : "ANYONE")
                        .preferredFacing(trimOrNull(request.getPreferredFacing()) != null
                                ? trimOrNull(request.getPreferredFacing()) : "ANY")
                        .build();
                preferenceRepository.save(pref);
            }
        }

        String token = jwtTokenProvider.generateToken(savedUser.getEmail());

        auditService.logAction(savedUser.getEmail(), savedUser.getRole().name(),
                "USER_REGISTERED", "User", savedUser.getId(), "New user registered with customized profile");
        log.info("New user registered: {} with role {}", savedUser.getEmail(), savedUser.getRole());

        return buildAuthResponse(token, savedUser);
    }

    public AuthDTO.AuthResponse login(AuthDTO.LoginRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.getPassword())
        );

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new BadRequestException("User not found"));

        if (user.getStatus() != User.UserStatus.ACTIVE) {
            throw new BadRequestException("Account is " + user.getStatus().name().toLowerCase() + ". Contact support.");
        }

        String token = jwtTokenProvider.generateToken(authentication);
        log.info("User logged in: {}", user.getEmail());

        return buildAuthResponse(token, user);
    }

    @Transactional(readOnly = true)
    public AuthDTO.UserSummary getProfile(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return toUserSummary(user);
    }

    @Transactional
    public AuthDTO.UserSummary updateProfile(String email, AuthDTO.UpdateProfileRequest req) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (trimOrNull(req.getFullName()) != null) user.setFullName(req.getFullName().trim());
        if (req.getPhone() != null) user.setPhone(trimOrNull(req.getPhone()));
        if (req.getOccupationType() != null) user.setOccupationType(req.getOccupationType());
        if (req.getPreferredLocation() != null) user.setPreferredLocation(trimOrNull(req.getPreferredLocation()));
        if (req.getCity() != null) user.setCity(trimOrNull(req.getCity()));
        if (req.getArea() != null) user.setArea(trimOrNull(req.getArea()));
        if (req.getGender() != null) user.setGender(trimOrNull(req.getGender()));
        if (req.getBio() != null) user.setBio(trimOrNull(req.getBio()));
        if (req.getProfilePhoto() != null) user.setProfilePhoto(trimOrNull(req.getProfilePhoto()));
        if (req.getEmergencyContactName() != null) user.setEmergencyContactName(trimOrNull(req.getEmergencyContactName()));
        if (req.getEmergencyContactPhone() != null) user.setEmergencyContactPhone(trimOrNull(req.getEmergencyContactPhone()));
        if (req.getBusinessName() != null) user.setBusinessName(trimOrNull(req.getBusinessName()));
        if (req.getUpiId() != null) user.setUpiId(trimOrNull(req.getUpiId()));
        if (req.getKycIdType() != null) user.setKycIdType(trimOrNull(req.getKycIdType()));
        if (req.getKycIdLast4() != null) user.setKycIdLast4(trimOrNull(req.getKycIdLast4()));
        if (req.getServiceAreas() != null) user.setServiceAreas(trimOrNull(req.getServiceAreas()));
        if (req.getAadhaarLast4() != null) {
            user.setAadhaarLast4(trimOrNull(req.getAadhaarLast4()));
            if (trimOrNull(req.getAadhaarLast4()) != null && user.getAadhaarStatus() != User.AadhaarStatus.VERIFIED) {
                user.setAadhaarStatus(User.AadhaarStatus.SUBMITTED);
            }
        }
        if (req.getAadhaarDocUrl() != null) {
            user.setAadhaarDocUrl(trimOrNull(req.getAadhaarDocUrl()));
            if (trimOrNull(req.getAadhaarDocUrl()) != null && user.getAadhaarStatus() != User.AadhaarStatus.VERIFIED) {
                user.setAadhaarStatus(User.AadhaarStatus.SUBMITTED);
            }
        }
        if (req.getLanguagesSpoken() != null) user.setLanguagesSpoken(trimOrNull(req.getLanguagesSpoken()));
        if (req.getHomeState() != null) user.setHomeState(trimOrNull(req.getHomeState()));
        user.setProfileCompleted(true);

        User saved = userRepository.save(user);
        auditService.logAction(email, saved.getRole().name(), "PROFILE_UPDATED", "User", saved.getId(), "Updated profile settings");
        return toUserSummary(saved);
    }

    private static String trimOrNull(String val) {
        if (val == null) return null;
        String t = val.trim();
        return t.isEmpty() ? null : t;
    }

    public static AuthDTO.UserSummary toUserSummary(User u) {
        return AuthDTO.UserSummary.builder()
                .id(u.getId())
                .fullName(u.getFullName())
                .email(u.getEmail())
                .phone(u.getPhone())
                .role(u.getRole().name())
                .status(u.getStatus().name())
                .occupationType(u.getOccupationType() != null ? u.getOccupationType().name() : null)
                .preferredLocation(u.getPreferredLocation())
                .city(u.getCity())
                .area(u.getArea())
                .gender(u.getGender())
                .bio(u.getBio())
                .profilePhoto(u.getProfilePhoto())
                .emergencyContactName(u.getEmergencyContactName())
                .emergencyContactPhone(u.getEmergencyContactPhone())
                .businessName(u.getBusinessName())
                .upiId(u.getUpiId())
                .kycIdType(u.getKycIdType())
                .kycIdLast4(u.getKycIdLast4())
                .serviceAreas(u.getServiceAreas())
                .aadhaarLast4(u.getAadhaarLast4())
                .aadhaarDocUrl(u.getAadhaarDocUrl())
                .aadhaarStatus(u.getAadhaarStatus() != null ? u.getAadhaarStatus().name() : "UNVERIFIED")
                .languagesSpoken(u.getLanguagesSpoken())
                .homeState(u.getHomeState())
                .profileCompleted(Boolean.TRUE.equals(u.getProfileCompleted()))
                .createdAt(u.getCreatedAt() != null ? u.getCreatedAt().toString() : null)
                .build();
    }

    private AuthDTO.AuthResponse buildAuthResponse(String token, User user) {
        return AuthDTO.AuthResponse.builder()
                .token(token)
                .tokenType("Bearer")
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .phone(user.getPhone())
                .role(user.getRole().name())
                .occupationType(user.getOccupationType() != null ? user.getOccupationType().name() : null)
                .preferredLocation(user.getPreferredLocation())
                .city(user.getCity())
                .area(user.getArea())
                .bio(user.getBio())
                .profilePhoto(user.getProfilePhoto())
                .gender(user.getGender())
                .businessName(user.getBusinessName())
                .upiId(user.getUpiId())
                .serviceAreas(user.getServiceAreas())
                .aadhaarLast4(user.getAadhaarLast4())
                .aadhaarStatus(user.getAadhaarStatus() != null ? user.getAadhaarStatus().name() : "UNVERIFIED")
                .languagesSpoken(user.getLanguagesSpoken())
                .homeState(user.getHomeState())
                .profileCompleted(Boolean.TRUE.equals(user.getProfileCompleted()))
                .build();
    }
}
