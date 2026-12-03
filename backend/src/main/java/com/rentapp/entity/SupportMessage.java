package com.rentapp.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "support_messages",
    indexes = {
        @Index(name = "idx_support_user_created", columnList = "user_id, created_at")
    }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SupportMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sender_id", nullable = false)
    private User sender;

    @Column(nullable = false, length = 2000)
    private String message;

    @Builder.Default
    private Boolean readByAdmin = false;

    @Builder.Default
    private Boolean readByUser = false;

    @CreationTimestamp
    private LocalDateTime createdAt;
}
