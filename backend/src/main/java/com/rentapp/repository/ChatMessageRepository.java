package com.rentapp.repository;

import com.rentapp.entity.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {
    List<ChatMessage> findByConnectRequestIdOrderByCreatedAtAsc(Long connectRequestId);
}
