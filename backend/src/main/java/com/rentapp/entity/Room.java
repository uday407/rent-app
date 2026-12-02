package com.rentapp.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Entity
@Table(
    name = "rooms",
    indexes = {
        @Index(name = "idx_rooms_property", columnList = "property_id")
    }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "property_id", nullable = false)
    private Property property;

    @Column(nullable = false)
    private String roomNumber;

    @Column(nullable = false)
    private Integer totalBeds;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private RoomType roomType = RoomType.SHARED;

    private String amenities;

    private String description;

    @Column(length = 2000)
    private String photoUrls;

    @Column(length = 1000)
    private String includedItems;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "room", cascade = CascadeType.ALL)
    private List<Bed> beds;

    public enum RoomType {
        SINGLE, SHARED, DORMITORY
    }
}
