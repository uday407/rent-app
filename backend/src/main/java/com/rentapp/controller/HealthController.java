package com.rentapp.controller;

import com.rentapp.service.PropertySearchCache;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class HealthController {

    private final JdbcTemplate jdbcTemplate;
    private final ObjectProvider<CacheManager> cacheManagerProvider;
    private final Instant startedAt = Instant.now();

    @GetMapping("/api/health")
    public ResponseEntity<Map<String, Object>> health() {
        long uptimeSeconds = Math.max(0, Duration.between(startedAt, Instant.now()).getSeconds());
        int cachedSearchEntries = countCachedSearches();
        try {
            jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("status", "UP");
            body.put("database", "UP");
            body.put("uptimeSeconds", uptimeSeconds);
            body.put("cachedSearchEntries", cachedSearchEntries);
            body.put("timestamp", Instant.now().toString());
            return ResponseEntity.ok()
                    .cacheControl(CacheControl.noStore())
                    .body(body);
        } catch (Exception e) {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("status", "DOWN");
            body.put("database", "DOWN");
            body.put("uptimeSeconds", uptimeSeconds);
            body.put("timestamp", Instant.now().toString());
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .cacheControl(CacheControl.noStore())
                    .body(body);
        }
    }

    private int countCachedSearches() {
        CacheManager cacheManager = cacheManagerProvider.getIfAvailable();
        if (cacheManager == null) {
            return 0;
        }
        Cache cache = cacheManager.getCache(PropertySearchCache.APPROVED_SEARCH_CACHE);
        if (cache != null && cache.getNativeCache() instanceof Map<?, ?> map) {
            return map.size();
        }
        return 0;
    }
}
