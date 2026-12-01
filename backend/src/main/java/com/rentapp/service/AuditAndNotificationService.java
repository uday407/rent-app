package com.rentapp.service;

import com.rentapp.dto.OperationsDTO;
import com.rentapp.entity.AuditLog;
import com.rentapp.entity.Notification;
import com.rentapp.entity.User;
import com.rentapp.exception.BadRequestException;
import com.rentapp.exception.ResourceNotFoundException;
import com.rentapp.repository.AuditLogRepository;
import com.rentapp.repository.NotificationRepository;
import com.rentapp.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AuditAndNotificationService {

    private final NotificationRepository notificationRepository;
    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    @Transactional
    public void notify(User user, String title, String message, Notification.NotificationType type) {
        if (user == null) return;
        notificationRepository.save(Notification.builder()
                .user(user)
                .title(title)
                .message(message)
                .type(type)
                .isRead(false)
                .build());
    }

    @Transactional
    public void logAction(String actorEmail, String actorRole, String action, String targetType, Long targetId, String details) {
        auditLogRepository.save(AuditLog.builder()
                .actorEmail(actorEmail)
                .actorRole(actorRole)
                .action(action)
                .targetType(targetType)
                .targetId(targetId)
                .details(details)
                .build());
    }

    @Transactional(readOnly = true)
    public List<OperationsDTO.NotificationResponse> getMyNotifications(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return notificationRepository.findByUserOrderByCreatedAtDesc(user)
                .stream()
                .map(this::toNotificationResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return notificationRepository.countByUserAndIsRead(user, false);
    }

    @Transactional
    public OperationsDTO.NotificationResponse markRead(Long id, String email) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        if (!notification.getUser().getEmail().equals(email)) {
            throw new BadRequestException("Not authorized to update this notification");
        }
        notification.setIsRead(true);
        return toNotificationResponse(notificationRepository.save(notification));
    }

    @Transactional
    public void markAllRead(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        List<Notification> unread = notificationRepository.findByUserAndIsRead(user, false);
        unread.forEach(n -> n.setIsRead(true));
        notificationRepository.saveAll(unread);
    }

    @Transactional(readOnly = true)
    public List<OperationsDTO.AuditLogResponse> getRecentAuditLogs() {
        return auditLogRepository.findTop100ByOrderByCreatedAtDesc()
                .stream()
                .map(log -> {
                    OperationsDTO.AuditLogResponse res = new OperationsDTO.AuditLogResponse();
                    res.setId(log.getId());
                    res.setActorEmail(log.getActorEmail());
                    res.setActorRole(log.getActorRole());
                    res.setAction(log.getAction());
                    res.setTargetType(log.getTargetType());
                    res.setTargetId(log.getTargetId());
                    res.setDetails(log.getDetails());
                    if (log.getCreatedAt() != null) res.setCreatedAt(log.getCreatedAt().toString());
                    return res;
                })
                .collect(Collectors.toList());
    }

    private OperationsDTO.NotificationResponse toNotificationResponse(Notification n) {
        OperationsDTO.NotificationResponse res = new OperationsDTO.NotificationResponse();
        res.setId(n.getId());
        res.setTitle(n.getTitle());
        res.setMessage(n.getMessage());
        res.setType(n.getType() != null ? n.getType().name() : "GENERAL");
        res.setIsRead(n.getIsRead());
        if (n.getCreatedAt() != null) res.setCreatedAt(n.getCreatedAt().toString());
        return res;
    }
}
