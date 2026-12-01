package com.rentapp.repository;

import com.rentapp.entity.RentPayment;
import com.rentapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RentPaymentRepository extends JpaRepository<RentPayment, Long> {
    List<RentPayment> findByTenantOrderByDueDateDesc(User tenant);
    List<RentPayment> findByLeaseLandlordOrderByDueDateDesc(User landlord);
    List<RentPayment> findByLeaseIdOrderByDueDateDesc(Long leaseId);
    List<RentPayment> findAllByOrderByDueDateDesc();
}
