package com.rentapp.repository;

import com.rentapp.entity.Notification;
import com.rentapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findByUserOrderByCreatedAtDesc(User user);
    List<Notification> findByUserAndIsRead(User user, Boolean isRead);
    long countByUserAndIsRead(User user, Boolean isRead);
}
