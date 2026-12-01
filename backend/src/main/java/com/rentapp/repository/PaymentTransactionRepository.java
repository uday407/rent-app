package com.rentapp.repository;

import com.rentapp.entity.PaymentTransaction;
import com.rentapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {
    Optional<PaymentTransaction> findByOrderId(String orderId);
    Optional<PaymentTransaction> findByGatewayOrderId(String gatewayOrderId);
    List<PaymentTransaction> findByPayerOrderByCreatedAtDesc(User payer);
    List<PaymentTransaction> findByPayeeOrderByCreatedAtDesc(User payee);
}
