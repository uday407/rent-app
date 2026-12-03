package com.rentapp.service;

import com.rentapp.dto.AuthDTO;
import com.rentapp.entity.Notification;
import com.rentapp.entity.PasswordResetToken;
import com.rentapp.entity.User;
import com.rentapp.entity.UserPreference;
import com.rentapp.exception.BadRequestException;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.PasswordResetTokenRepository;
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

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final AuditAndNotificationService auditService;
    private final EmailOtpService emailOtpService;
    private final SecureRandom secureRandom = new SecureRandom();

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
        String rawIdentifier = request.getEmail().trim();
        String resolvedEmail = rawIdentifier.toLowerCase();

        if (!rawIdentifier.contains("@") && userRepository.findByEmail(resolvedEmail).isEmpty()) {
            String digits = rawIdentifier.replaceAll("\\D", "");
            if (digits.length() >= 7) {
                String tail10 = digits.length() >= 10 ? digits.substring(digits.length() - 10) : digits;
                List<User> phoneMatches = userRepository.findAll().stream()
                        .filter(u -> u.getPhone() != null && !u.getPhone().isBlank())
                        .filter(u -> {
                            String pDigits = u.getPhone().replaceAll("\\D", "");
                            if (pDigits.isEmpty()) return false;
                            if (pDigits.equals(digits)) return true;
                            if (digits.length() >= 10 && pDigits.length() >= 10) {
                                return pDigits.substring(pDigits.length() - 10).equals(tail10);
                            }
                            return false;
                        })
                        .toList();
                if (phoneMatches.size() == 1) {
                    resolvedEmail = phoneMatches.get(0).getEmail();
                } else if (phoneMatches.size() > 1) {
                    throw new BadRequestException("Multiple accounts share this phone number. Please sign in with your Email ID.");
                }
            }
        }

        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(resolvedEmail, request.getPassword())
        );

        User user = userRepository.findByEmail(resolvedEmail)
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

    @Transactional
    public void changePassword(String email, AuthDTO.ChangePasswordRequest req) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (!passwordEncoder.matches(req.getCurrentPassword(), user.getPassword())) {
            throw new BadRequestException("Current password is incorrect");
        }
        if (req.getCurrentPassword().equals(req.getNewPassword())) {
            throw new BadRequestException("New password must be different from current password");
        }
        user.setPassword(passwordEncoder.encode(req.getNewPassword()));
        userRepository.save(user);
        auditService.notify(user, "Password Updated",
                "Your account password was changed successfully.", Notification.NotificationType.GENERAL);
        auditService.logAction(email, user.getRole().name(), "PASSWORD_CHANGED", "User", user.getId(), "User updated password");
    }

    @Transactional
    public String requestPasswordReset(String email) {
        if (!emailOtpService.isConfigured()) {
            throw new BadRequestException("Email verification is not enabled yet. Please ask Admin to reset your password.");
        }
        String normalized = email.trim().toLowerCase();
        userRepository.findByEmail(normalized).ifPresent(user -> {
            if (user.getStatus() == User.UserStatus.ACTIVE) {
                List<PasswordResetToken> previous = resetTokenRepository.findByUserAndUsedFalse(user);
                for (PasswordResetToken old : previous) old.setUsed(true);
                resetTokenRepository.saveAll(previous);

                String otp = String.format("%06d", secureRandom.nextInt(1_000_000));
                PasswordResetToken token = PasswordResetToken.builder()
                        .user(user)
                        .otpHash(sha256Hex(otp))
                        .expiresAt(LocalDateTime.now().plusMinutes(10))
                        .attempts(0)
                        .used(false)
                        .build();
                resetTokenRepository.save(token);
                emailOtpService.sendPasswordResetOtp(user.getEmail(), user.getFullName(), otp);
                auditService.logAction(user.getEmail(), user.getRole().name(),
                        "PASSWORD_RESET_OTP_SENT", "User", user.getId(), "Sent 6-digit email OTP");
            }
        });
        return "If an account exists for that email, a 6-digit verification code has been sent (valid for 10 minutes).";
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public void resetPasswordWithOtp(AuthDTO.ResetPasswordRequest req) {
        String normalized = req.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmail(normalized)
                .orElseThrow(() -> new BadRequestException("Invalid or expired verification code"));

        PasswordResetToken token = resetTokenRepository.findTopByUserAndUsedFalseOrderByCreatedAtDesc(user)
                .orElseThrow(() -> new BadRequestException("No active verification code found. Please request a new code."));

        if (token.getExpiresAt().isBefore(LocalDateTime.now())) {
            token.setUsed(true);
            resetTokenRepository.save(token);
            throw new BadRequestException("Verification code has expired. Please request a new 6-digit code.");
        }
        if (token.getAttempts() >= 5) {
            token.setUsed(true);
            resetTokenRepository.save(token);
            throw new BadRequestException("Too many incorrect attempts. Please request a new verification code.");
        }

        byte[] expected = token.getOtpHash().getBytes(StandardCharsets.UTF_8);
        byte[] actual = sha256Hex(req.getOtp().trim()).getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(expected, actual)) {
            token.setAttempts(token.getAttempts() + 1);
            if (token.getAttempts() >= 5) token.setUsed(true);
            resetTokenRepository.save(token);
            throw new BadRequestException("Incorrect verification code. Please check your email and try again.");
        }

        token.setUsed(true);
        resetTokenRepository.save(token);
        user.setPassword(passwordEncoder.encode(req.getNewPassword()));
        userRepository.save(user);
        auditService.notify(user, "Password Reset Successful",
                "Your password was reset after email OTP verification.", Notification.NotificationType.GENERAL);
        auditService.logAction(user.getEmail(), user.getRole().name(),
                "PASSWORD_RESET_OTP", "User", user.getId(), "Reset password via email OTP");
    }

    @Transactional
    public void adminResetPassword(Long userId, String newPassword, String adminEmail) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.getRole() == User.Role.ADMIN && !user.getEmail().equalsIgnoreCase(adminEmail)) {
            throw new BadRequestException("Cannot reset another Admin account password");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        List<PasswordResetToken> open = resetTokenRepository.findByUserAndUsedFalse(user);
        for (PasswordResetToken t : open) t.setUsed(true);
        resetTokenRepository.saveAll(open);
        auditService.notify(user, "Password Reset by Admin",
                "An administrator set a temporary password for your account. Please change it in Profile after signing in.",
                Notification.NotificationType.GENERAL);
        auditService.logAction(adminEmail, "ADMIN", "ADMIN_PASSWORD_RESET", "User", userId,
                "Admin reset password for " + user.getEmail());
    }

    @Transactional
    public AuthDTO.AuthResponse changeEmail(String currentEmail, AuthDTO.ChangeEmailRequest req) {
        User user = userRepository.findByEmail(currentEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (!passwordEncoder.matches(req.getCurrentPassword(), user.getPassword())) {
            throw new BadRequestException("Current password is incorrect");
        }
        String nextEmail = req.getNewEmail().trim().toLowerCase();
        if (nextEmail.equalsIgnoreCase(user.getEmail())) {
            throw new BadRequestException("New email must be different from your current email");
        }
        if (userRepository.existsByEmail(nextEmail)) {
            throw new BadRequestException("Email already registered: " + nextEmail);
        }

        String oldEmail = user.getEmail();
        user.setEmail(nextEmail);
        User saved = userRepository.save(user);

        String newToken = jwtTokenProvider.generateToken(saved.getEmail());
        auditService.notify(saved, "Login Email Updated",
                "Your login email was updated from " + oldEmail + " to " + nextEmail + ".",
                Notification.NotificationType.GENERAL);
        auditService.logAction(nextEmail, saved.getRole().name(), "EMAIL_CHANGED", "User", saved.getId(),
                "Email changed: " + oldEmail + " -> " + nextEmail);

        return buildAuthResponse(newToken, saved);
    }

    @Transactional
    public AuthDTO.UserSummary adminUpdateUserEmail(Long userId, String newEmail, String adminEmail) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.getRole() == User.Role.ADMIN && !user.getEmail().equalsIgnoreCase(adminEmail)) {
            throw new BadRequestException("Cannot change another Admin account email");
        }
        String nextEmail = newEmail.trim().toLowerCase();
        if (nextEmail.equalsIgnoreCase(user.getEmail())) {
            throw new BadRequestException("New email is identical to the current email");
        }
        if (userRepository.existsByEmail(nextEmail)) {
            throw new BadRequestException("Email already registered: " + nextEmail);
        }

        String oldEmail = user.getEmail();
        user.setEmail(nextEmail);
        User saved = userRepository.save(user);
        auditService.notify(saved, "Login Email Updated by Admin",
                "Platform Admin updated your login email from " + oldEmail + " to " + nextEmail + ".",
                Notification.NotificationType.GENERAL);
        auditService.logAction(adminEmail, "ADMIN", "ADMIN_EMAIL_UPDATED", "User", userId,
                "Email updated: " + oldEmail + " -> " + nextEmail);

        return toUserSummary(saved);
    }

    @Transactional
    public AuthDTO.UserSummary adminCreateUser(AuthDTO.AdminCreateUserRequest req, String adminEmail) {
        if (req.getRole() == User.Role.ADMIN) {
            throw new BadRequestException("Creating ADMIN accounts via this form is restricted.");
        }
        String normalizedEmail = req.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new BadRequestException("Email already registered: " + normalizedEmail);
        }
        User created = userRepository.save(User.builder()
                .fullName(req.getFullName().trim())
                .email(normalizedEmail)
                .phone(trimOrNull(req.getPhone()))
                .password(passwordEncoder.encode(req.getPassword()))
                .role(req.getRole())
                .status(User.UserStatus.ACTIVE)
                .aadhaarStatus(User.AadhaarStatus.UNVERIFIED)
                .profileCompleted(false)
                .build());

        auditService.notify(created, "Account Created by Admin",
                "Welcome! Your " + created.getRole().name() + " account was created. You can sign in using "
                        + created.getEmail() + (created.getPhone() != null ? " or phone " + created.getPhone() : "") + ".",
                Notification.NotificationType.GENERAL);
        auditService.logAction(adminEmail, "ADMIN", "ADMIN_USER_CREATED", "User", created.getId(),
                "Created " + created.getRole().name() + " user: " + created.getEmail());

        return toUserSummary(created);
    }

    private static String sha256Hex(String raw) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
