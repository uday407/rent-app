package com.rentapp.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.util.Locale;

/**
 * Coordinates caching and transactional invalidation for approved property search results.
 */
@Component
@RequiredArgsConstructor
public class PropertySearchCache {

    public static final String APPROVED_SEARCH_CACHE = "approvedPropertySearch";

    private final ObjectProvider<CacheManager> cacheManagerProvider;

    public static String buildKey(
            String city,
            String area,
            BigDecimal maxRent,
            Object furnishing,
            Object propertyType,
            Boolean availableOnly,
            String houseFacing,
            String genderPreference) {
        return String.join("|",
                normLower(city),
                normLower(area),
                maxRent != null ? maxRent.stripTrailingZeros().toPlainString() : "",
                furnishing != null ? furnishing.toString() : "",
                propertyType != null ? propertyType.toString() : "",
                Boolean.TRUE.equals(availableOnly) ? "true" : "false",
                normUpper(houseFacing),
                normUpper(genderPreference)
        );
    }

    private static String normLower(String s) {
        return s == null ? "" : s.trim().toLowerCase(Locale.ROOT);
    }

    private static String normUpper(String s) {
        return s == null ? "" : s.trim().toUpperCase(Locale.ROOT);
    }

    /**
     * Clears the search cache after the active database transaction commits,
     * ensuring rollbacks never invalidate cached results and post-commit reads see fresh data.
     */
    public void evictAllAfterCommit() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    clearNow();
                }
            });
        } else {
            clearNow();
        }
    }

    @Scheduled(fixedRate = 300000)
    public void clearPeriodically() {
        clearNow();
    }

    public void clearNow() {
        CacheManager cacheManager = cacheManagerProvider.getIfAvailable();
        if (cacheManager != null) {
            Cache cache = cacheManager.getCache(APPROVED_SEARCH_CACHE);
            if (cache != null) {
                cache.clear();
            }
        }
    }
}
