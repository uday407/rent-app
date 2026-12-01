package com.rentapp.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "audit_logs")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String actorEmail;

    private String actorRole;

    @Column(nullable = false)
    private String action;

    private String targetType;
    private Long targetId;

    @Column(length = 1000)
    private String details;

    @CreationTimestamp
    private LocalDateTime createdAt;
}
