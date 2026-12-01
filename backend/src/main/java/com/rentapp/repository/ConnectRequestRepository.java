package com.rentapp.repository;

import com.rentapp.entity.ConnectRequest;
import com.rentapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ConnectRequestRepository extends JpaRepository<ConnectRequest, Long> {
    List<ConnectRequest> findBySenderOrReceiverOrderByCreatedAtDesc(User sender, User receiver);

    @Query("SELECT c FROM ConnectRequest c WHERE (c.sender.id = :u1 AND c.receiver.id = :u2) OR (c.sender.id = :u2 AND c.receiver.id = :u1)")
    Optional<ConnectRequest> findBetweenUsers(@Param("u1") Long user1Id, @Param("u2") Long user2Id);
}
