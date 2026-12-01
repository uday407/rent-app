package com.rentapp.config;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

@Configuration
@Profile("prod")
@Slf4j
public class ProductionSecurityValidator {

    private static final String DEFAULT_JWT = "RentApp2024SecretKeyForJWTTokenGenerationAndValidationMustBe256BitsLong";

    @Value("${app.jwt.secret:}")
    private String jwtSecret;

    @Value("${app.payment.razorpay.key-id:}")
    private String razorpayKeyId;

    @Value("${app.payment.razorpay.key-secret:}")
    private String razorpayKeySecret;

    @PostConstruct
    public void validateProductionConfig() {
        if (jwtSecret == null || jwtSecret.isBlank() || DEFAULT_JWT.equals(jwtSecret) || jwtSecret.length() < 32) {
            throw new IllegalStateException(
                    "PRODUCTION CONFIG ERROR: Set a strong private JWT_SECRET (minimum 32 characters) before starting in 'prod' profile.");
        }
        if (razorpayKeyId == null || razorpayKeyId.isBlank() || razorpayKeySecret == null || razorpayKeySecret.isBlank()) {
            log.warn("Razorpay keys are not set in 'prod' profile; live checkout calls will fail until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are configured.");
        }
        log.info("Production security configuration validated successfully.");
    }
}
