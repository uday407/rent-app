package com.rentapp.service;

import com.rentapp.dto.SupportDTO;
import com.rentapp.entity.Notification;
import com.rentapp.entity.SupportMessage;
import com.rentapp.entity.User;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.SupportMessageRepository;
import com.rentapp.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SupportService {

    private final SupportMessageRepository supportRepository;
    private final UserRepository userRepository;
    private final AuditAndNotificationService auditService;

    @Transactional
    public List<SupportDTO.MessageResponse> getMyMessages(String email) {
        User me = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        List<SupportMessage> msgs = supportRepository.findByUserIdOrderByCreatedAtAsc(me.getId());
        msgs.stream().filter(m -> !Boolean.TRUE.equals(m.getReadByUser())).forEach(m -> {
            m.setReadByUser(true);
            supportRepository.save(m);
        });
        return msgs.stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional
    public SupportDTO.MessageResponse sendMyMessage(String email, String text) {
        User me = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        SupportMessage saved = supportRepository.save(SupportMessage.builder()
                .user(me)
                .sender(me)
                .message(text.trim())
                .readByAdmin(false)
                .readByUser(true)
                .build());

        userRepository.findAll().stream()
                .filter(u -> u.getRole() == User.Role.ADMIN && !u.getId().equals(me.getId()))
                .forEach(admin -> auditService.notify(
                        admin,
                        "Support Message from " + me.getFullName() + " (" + me.getRole().name() + ")",
                        text.trim().length() > 140 ? text.trim().substring(0, 140) + "..." : text.trim(),
                        Notification.NotificationType.GENERAL
                ));
        auditService.logAction(email, me.getRole().name(), "SUPPORT_MSG_SENT", "SupportMessage", saved.getId(), "User -> Admin");
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<SupportDTO.ThreadSummary> getAllThreads() {
        List<SupportMessage> all = supportRepository.findAllByOrderByCreatedAtDesc();
        Map<Long, SupportDTO.ThreadSummary> map = new LinkedHashMap<>();
        for (SupportMessage m : all) {
            User threadUser = m.getUser();
            SupportDTO.ThreadSummary existing = map.get(threadUser.getId());
            boolean unreadForAdmin = m.getSender().getRole() != User.Role.ADMIN && !Boolean.TRUE.equals(m.getReadByAdmin());
            if (existing == null) {
                map.put(threadUser.getId(), SupportDTO.ThreadSummary.builder()
                        .userId(threadUser.getId())
                        .userName(threadUser.getFullName())
                        .userEmail(threadUser.getEmail())
                        .userRole(threadUser.getRole().name())
                        .lastMessage(m.getMessage())
                        .lastSenderName(m.getSender().getFullName())
                        .lastAt(m.getCreatedAt() != null ? m.getCreatedAt().toString() : null)
                        .unreadCount(unreadForAdmin ? 1 : 0)
                        .build());
            } else if (unreadForAdmin) {
                existing.setUnreadCount(existing.getUnreadCount() + 1);
            }
        }
        return new ArrayList<>(map.values());
    }

    @Transactional
    public List<SupportDTO.MessageResponse> getUserThreadForAdmin(Long userId) {
        if (!userRepository.existsById(userId)) {
            throw new ResourceNotFoundException("User not found: " + userId);
        }
        List<SupportMessage> msgs = supportRepository.findByUserIdOrderByCreatedAtAsc(userId);
        msgs.stream().filter(m -> !Boolean.TRUE.equals(m.getReadByAdmin())).forEach(m -> {
            m.setReadByAdmin(true);
            supportRepository.save(m);
        });
        return msgs.stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional
    public SupportDTO.MessageResponse replyAsAdmin(Long userId, String adminEmail, String text) {
        User targetUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + userId));
        User admin = userRepository.findByEmail(adminEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Admin not found"));

        SupportMessage saved = supportRepository.save(SupportMessage.builder()
                .user(targetUser)
                .sender(admin)
                .message(text.trim())
                .readByAdmin(true)
                .readByUser(false)
                .build());

        auditService.notify(
                targetUser,
                "Reply from Admin Support",
                text.trim().length() > 140 ? text.trim().substring(0, 140) + "..." : text.trim(),
                Notification.NotificationType.GENERAL
        );
        auditService.logAction(adminEmail, "ADMIN", "ADMIN_SUPPORT_REPLY", "User", userId, "Admin -> " + targetUser.getEmail());
        return toResponse(saved);
    }

    private SupportDTO.MessageResponse toResponse(SupportMessage m) {
        return SupportDTO.MessageResponse.builder()
                .id(m.getId())
                .userId(m.getUser().getId())
                .senderId(m.getSender().getId())
                .senderName(m.getSender().getFullName())
                .senderRole(m.getSender().getRole().name())
                .fromAdmin(m.getSender().getRole() == User.Role.ADMIN)
                .message(m.getMessage())
                .createdAt(m.getCreatedAt() != null ? m.getCreatedAt().toString() : null)
                .build();
    }
}
