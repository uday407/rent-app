package com.rentapp.service;

import com.rentapp.dto.RoommateDTO;
import com.rentapp.entity.*;
import com.rentapp.exception.BadRequestException;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RoommateService {

    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final ConnectRequestRepository connectRequestRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final AuditAndNotificationService auditService;

    private static final String MATCH_DISCLAIMER =
            "Compatibility score is a lifestyle preference recommendation only, not a behavioral guarantee.";

    @Transactional
    public RoommateDTO.PreferenceResponse savePreferences(RoommateDTO.PreferenceRequest req, String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        UserPreference pref = preferenceRepository.findByUser(user)
                .orElse(UserPreference.builder().user(user).build());

        pref.setBudgetMin(req.getBudgetMin());
        pref.setBudgetMax(req.getBudgetMax());
        pref.setPreferredCity(req.getPreferredCity());
        pref.setPreferredArea(req.getPreferredArea());
        pref.setOccupationType(req.getOccupationType() != null ? req.getOccupationType() : user.getOccupationType());
        pref.setWorkTiming(req.getWorkTiming());
        if (req.getFoodPreference() != null) pref.setFoodPreference(req.getFoodPreference());
        if (req.getSleepSchedule() != null) pref.setSleepSchedule(req.getSleepSchedule());
        if (req.getWorkFromHome() != null) pref.setWorkFromHome(req.getWorkFromHome());
        if (req.getSmoker() != null) pref.setSmoker(req.getSmoker());
        if (req.getCleanlinessLevel() != null) pref.setCleanlinessLevel(req.getCleanlinessLevel());
        pref.setOtherPreferences(req.getOtherPreferences());
        pref.setLanguagesSpoken(req.getLanguagesSpoken());
        pref.setHomeState(req.getHomeState());
        pref.setRoommateRegionPreference(req.getRoommateRegionPreference() != null && !req.getRoommateRegionPreference().isBlank()
                ? req.getRoommateRegionPreference() : "ANYONE");
        pref.setPreferredFacing(req.getPreferredFacing() != null && !req.getPreferredFacing().isBlank()
                ? req.getPreferredFacing() : "ANY");

        return toPrefResponse(preferenceRepository.save(pref));
    }

    @Transactional(readOnly = true)
    public RoommateDTO.PreferenceResponse getMyPreferences(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return preferenceRepository.findByUser(user)
                .map(this::toPrefResponse)
                .orElseGet(() -> {
                    RoommateDTO.PreferenceResponse empty = new RoommateDTO.PreferenceResponse();
                    empty.setUserId(user.getId());
                    empty.setFullName(user.getFullName());
                    empty.setOccupationType(user.getOccupationType() != null ? user.getOccupationType().name() : "WORKING_PROFESSIONAL");
                    empty.setPreferredCity(user.getCity());
                    empty.setPreferredArea(user.getPreferredLocation() != null ? user.getPreferredLocation() : user.getArea());
                    empty.setLanguagesSpoken(user.getLanguagesSpoken());
                    empty.setHomeState(user.getHomeState());
                    empty.setRoommateRegionPreference("ANYONE");
                    empty.setPreferredFacing("ANY");
                    return empty;
                });
    }

    @Transactional(readOnly = true)
    public List<RoommateDTO.MatchResponse> findMatches(String email) {
        User me = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        UserPreference myPref = preferenceRepository.findByUser(me)
                .orElseThrow(() -> new BadRequestException("Please save your Roommate Preferences profile first to see compatibility matches."));

        return preferenceRepository.findByUserIdNot(me.getId()).stream()
                .filter(other -> other.getUser().getRole() == User.Role.TENANT
                        && other.getUser().getStatus() == User.UserStatus.ACTIVE)
                .map(other -> buildMatch(me, myPref, other))
                .sorted(Comparator.comparingInt(RoommateDTO.MatchResponse::getCompatibilityScore).reversed())
                .collect(Collectors.toList());
    }

    private RoommateDTO.MatchResponse buildMatch(User me, UserPreference a, UserPreference b) {
        int score = 0;
        List<String> reasons = new ArrayList<>();

        // 1. Budget overlap (25 pts)
        if (a.getBudgetMin() != null && a.getBudgetMax() != null && b.getBudgetMin() != null && b.getBudgetMax() != null) {
            BigDecimal overlapMin = a.getBudgetMin().max(b.getBudgetMin());
            BigDecimal overlapMax = a.getBudgetMax().min(b.getBudgetMax());
            if (overlapMin.compareTo(overlapMax) <= 0) {
                score += 25;
                reasons.add("Matching budget range");
            } else {
                score += 8;
            }
        } else {
            score += 12;
        }

        // 2. Area / City match (20 pts)
        if (a.getPreferredArea() != null && b.getPreferredArea() != null
                && a.getPreferredArea().equalsIgnoreCase(b.getPreferredArea())) {
            score += 20;
            reasons.add("Same preferred area (" + b.getPreferredArea() + ")");
        } else if (a.getPreferredCity() != null && b.getPreferredCity() != null
                && a.getPreferredCity().equalsIgnoreCase(b.getPreferredCity())) {
            score += 12;
            reasons.add("Same city (" + b.getPreferredCity() + ")");
        }

        // 3. Food habit (15 pts)
        if (a.getFoodPreference() == b.getFoodPreference()
                || a.getFoodPreference() == UserPreference.FoodPreference.NO_PREFERENCE
                || b.getFoodPreference() == UserPreference.FoodPreference.NO_PREFERENCE) {
            score += 15;
            reasons.add("Compatible food habit (" + b.getFoodPreference() + ")");
        }

        // 4. Sleep schedule (15 pts)
        if (a.getSleepSchedule() == b.getSleepSchedule()
                || a.getSleepSchedule() == UserPreference.SleepSchedule.NO_PREFERENCE
                || b.getSleepSchedule() == UserPreference.SleepSchedule.NO_PREFERENCE) {
            score += 15;
            reasons.add("Aligned sleep schedule");
        }

        // 5. Cleanliness (15 pts)
        if (a.getCleanlinessLevel() == b.getCleanlinessLevel()) {
            score += 15;
            reasons.add("Same cleanliness expectation (" + b.getCleanlinessLevel() + ")");
        } else {
            score += 7;
        }

        // 6. Smoking preference (10 pts)
        if (Boolean.FALSE.equals(a.getSmoker()) && Boolean.FALSE.equals(b.getSmoker())) {
            score += 10;
            reasons.add("Both non-smokers");
        } else if (Boolean.TRUE.equals(a.getSmoker()) == Boolean.TRUE.equals(b.getSmoker())) {
            score += 10;
        }

        // 7. Optional shared languages (bonus up to 10 pts)
        if (a.getLanguagesSpoken() != null && b.getLanguagesSpoken() != null) {
            List<String> langsA = Arrays.stream(a.getLanguagesSpoken().split(","))
                    .map(s -> s.trim().toLowerCase()).filter(s -> !s.isEmpty()).toList();
            List<String> langsB = Arrays.stream(b.getLanguagesSpoken().split(","))
                    .map(s -> s.trim().toLowerCase()).filter(s -> !s.isEmpty()).toList();
            List<String> common = langsA.stream().filter(langsB::contains).toList();
            if (!common.isEmpty()) {
                score += 10;
                reasons.add("Speaks " + String.join(", ", common));
            }
        }

        // 8. Optional regional/home-state preference & facing alignment
        String regPref = a.getRoommateRegionPreference();
        if (regPref != null && !regPref.equalsIgnoreCase("ANYONE") && b.getHomeState() != null) {
            String targetState = regPref.equalsIgnoreCase("SAME_STATE") ? a.getHomeState() : regPref.replace('_', ' ');
            if (targetState != null && b.getHomeState().equalsIgnoreCase(targetState)) {
                score += 10;
                reasons.add("Matches region preference (" + b.getHomeState() + ")");
            } else {
                score = Math.max(15, score - 12);
            }
        }
        if (a.getPreferredFacing() != null && !"ANY".equalsIgnoreCase(a.getPreferredFacing())
                && a.getPreferredFacing().equalsIgnoreCase(b.getPreferredFacing())) {
            score += 5;
            reasons.add("Both prefer " + b.getPreferredFacing() + " facing");
        }

        if (reasons.isEmpty()) reasons.add("Open to shared accommodation");

        RoommateDTO.MatchResponse res = new RoommateDTO.MatchResponse();
        res.setUserId(b.getUser().getId());
        res.setFullName(b.getUser().getFullName());
        res.setOccupationType(b.getOccupationType() != null ? b.getOccupationType().name() : null);
        res.setPreferredCity(b.getPreferredCity());
        res.setPreferredArea(b.getPreferredArea());
        res.setBudgetMin(b.getBudgetMin());
        res.setBudgetMax(b.getBudgetMax());
        res.setFoodPreference(b.getFoodPreference() != null ? b.getFoodPreference().name() : null);
        res.setSleepSchedule(b.getSleepSchedule() != null ? b.getSleepSchedule().name() : null);
        res.setWorkFromHome(b.getWorkFromHome());
        res.setSmoker(b.getSmoker());
        res.setCleanlinessLevel(b.getCleanlinessLevel() != null ? b.getCleanlinessLevel().name() : null);
        res.setLanguagesSpoken(b.getLanguagesSpoken() != null ? b.getLanguagesSpoken() : b.getUser().getLanguagesSpoken());
        res.setHomeState(b.getHomeState() != null ? b.getHomeState() : b.getUser().getHomeState());
        res.setRoommateRegionPreference(b.getRoommateRegionPreference());
        res.setPreferredFacing(b.getPreferredFacing());
        res.setAadhaarStatus(b.getUser().getAadhaarStatus() != null ? b.getUser().getAadhaarStatus().name() : "UNVERIFIED");
        res.setCompatibilityScore(Math.min(100, score));
        res.setMatchReasons(reasons);
        res.setDisclaimer(MATCH_DISCLAIMER);

        Optional<ConnectRequest> existing = connectRequestRepository.findBetweenUsers(me.getId(), b.getUser().getId());
        if (existing.isPresent()) {
            res.setConnectRequestId(existing.get().getId());
            res.setConnectStatus(existing.get().getStatus().name());
        } else {
            res.setConnectStatus("NONE");
        }
        return res;
    }

    @Transactional
    public RoommateDTO.ConnectResponse sendConnectRequest(RoommateDTO.ConnectPayload payload, String senderEmail) {
        User sender = userRepository.findByEmail(senderEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        User receiver = userRepository.findById(payload.getReceiverId())
                .orElseThrow(() -> new ResourceNotFoundException("Target user not found"));

        if (sender.getId().equals(receiver.getId())) {
            throw new BadRequestException("Cannot send connect request to yourself");
        }

        Optional<ConnectRequest> existing = connectRequestRepository.findBetweenUsers(sender.getId(), receiver.getId());
        if (existing.isPresent()) {
            throw new BadRequestException("Connect request already exists with status: " + existing.get().getStatus());
        }

        ConnectRequest req = ConnectRequest.builder()
                .sender(sender)
                .receiver(receiver)
                .introMessage(payload.getIntroMessage())
                .status(ConnectRequest.RequestStatus.PENDING)
                .build();
        ConnectRequest saved = connectRequestRepository.save(req);

        auditService.notify(receiver,
                "New Roommate Connect Request",
                sender.getFullName() + " wants to connect with you for shared accommodation.",
                Notification.NotificationType.GENERAL);

        return toConnectResponse(saved);
    }

    @Transactional
    public RoommateDTO.ConnectResponse respondToConnect(Long requestId, ConnectRequest.RequestStatus status, String email) {
        ConnectRequest req = connectRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Connect request not found"));
        if (!req.getReceiver().getEmail().equals(email)) {
            throw new BadRequestException("Only the recipient can accept or reject this request");
        }
        if (status == ConnectRequest.RequestStatus.PENDING) {
            throw new BadRequestException("Invalid status transition");
        }
        req.setStatus(status);
        ConnectRequest saved = connectRequestRepository.save(req);

        auditService.notify(req.getSender(),
                "Roommate Request " + status.name(),
                req.getReceiver().getFullName() + " " + status.name().toLowerCase() + " your connect request.",
                Notification.NotificationType.GENERAL);

        return toConnectResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<RoommateDTO.ConnectResponse> getMyConnections(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return connectRequestRepository.findBySenderOrReceiverOrderByCreatedAtDesc(user, user)
                .stream().map(this::toConnectResponse).collect(Collectors.toList());
    }

    @Transactional
    public RoommateDTO.ChatResponse sendMessage(Long connectRequestId, RoommateDTO.ChatPayload payload, String senderEmail) {
        ConnectRequest conn = connectRequestRepository.findById(connectRequestId)
                .orElseThrow(() -> new ResourceNotFoundException("Connection not found"));
        if (conn.getStatus() != ConnectRequest.RequestStatus.ACCEPTED) {
            throw new BadRequestException("Chat is enabled only after connect request is ACCEPTED");
        }
        User sender = userRepository.findByEmail(senderEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        boolean isParticipant = conn.getSender().getId().equals(sender.getId())
                || conn.getReceiver().getId().equals(sender.getId());
        if (!isParticipant) {
            throw new BadRequestException("You are not part of this conversation");
        }

        User receiver = conn.getSender().getId().equals(sender.getId()) ? conn.getReceiver() : conn.getSender();
        ChatMessage msg = ChatMessage.builder()
                .connectRequest(conn)
                .sender(sender)
                .receiver(receiver)
                .content(payload.getContent().trim())
                .build();
        return toChatResponse(chatMessageRepository.save(msg));
    }

    @Transactional(readOnly = true)
    public List<RoommateDTO.ChatResponse> getMessages(Long connectRequestId, String email) {
        ConnectRequest conn = connectRequestRepository.findById(connectRequestId)
                .orElseThrow(() -> new ResourceNotFoundException("Connection not found"));
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        boolean isParticipant = conn.getSender().getId().equals(user.getId())
                || conn.getReceiver().getId().equals(user.getId());
        if (!isParticipant) {
            throw new BadRequestException("Not authorized to view this conversation");
        }
        return chatMessageRepository.findByConnectRequestIdOrderByCreatedAtAsc(connectRequestId)
                .stream().map(this::toChatResponse).collect(Collectors.toList());
    }

    private RoommateDTO.PreferenceResponse toPrefResponse(UserPreference p) {
        RoommateDTO.PreferenceResponse res = new RoommateDTO.PreferenceResponse();
        res.setUserId(p.getUser().getId());
        res.setFullName(p.getUser().getFullName());
        res.setBudgetMin(p.getBudgetMin());
        res.setBudgetMax(p.getBudgetMax());
        res.setPreferredCity(p.getPreferredCity());
        res.setPreferredArea(p.getPreferredArea());
        res.setOccupationType(p.getOccupationType() != null ? p.getOccupationType().name() : null);
        res.setWorkTiming(p.getWorkTiming());
        res.setFoodPreference(p.getFoodPreference() != null ? p.getFoodPreference().name() : null);
        res.setSleepSchedule(p.getSleepSchedule() != null ? p.getSleepSchedule().name() : null);
        res.setWorkFromHome(p.getWorkFromHome());
        res.setSmoker(p.getSmoker());
        res.setCleanlinessLevel(p.getCleanlinessLevel() != null ? p.getCleanlinessLevel().name() : null);
        res.setOtherPreferences(p.getOtherPreferences());
        res.setLanguagesSpoken(p.getLanguagesSpoken() != null ? p.getLanguagesSpoken() : p.getUser().getLanguagesSpoken());
        res.setHomeState(p.getHomeState() != null ? p.getHomeState() : p.getUser().getHomeState());
        res.setRoommateRegionPreference(p.getRoommateRegionPreference() != null ? p.getRoommateRegionPreference() : "ANYONE");
        res.setPreferredFacing(p.getPreferredFacing() != null ? p.getPreferredFacing() : "ANY");
        return res;
    }

    private RoommateDTO.ConnectResponse toConnectResponse(ConnectRequest c) {
        RoommateDTO.ConnectResponse res = new RoommateDTO.ConnectResponse();
        res.setId(c.getId());
        res.setSenderId(c.getSender().getId());
        res.setSenderName(c.getSender().getFullName());
        res.setReceiverId(c.getReceiver().getId());
        res.setReceiverName(c.getReceiver().getFullName());
        res.setStatus(c.getStatus().name());
        res.setIntroMessage(c.getIntroMessage());
        if (c.getCreatedAt() != null) res.setCreatedAt(c.getCreatedAt().toString());
        return res;
    }

    private RoommateDTO.ChatResponse toChatResponse(ChatMessage m) {
        RoommateDTO.ChatResponse res = new RoommateDTO.ChatResponse();
        res.setId(m.getId());
        res.setConnectRequestId(m.getConnectRequest().getId());
        res.setSenderId(m.getSender().getId());
        res.setSenderName(m.getSender().getFullName());
        res.setReceiverId(m.getReceiver().getId());
        res.setContent(m.getContent());
        if (m.getCreatedAt() != null) res.setCreatedAt(m.getCreatedAt().toString());
        return res;
    }
}
