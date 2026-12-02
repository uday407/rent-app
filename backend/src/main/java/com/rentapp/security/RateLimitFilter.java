package com.rentapp.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class RateLimitFilter extends OncePerRequestFilter {

    @Value("${app.security.rate-limit-enabled:true}")
    private boolean rateLimitEnabled;

    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        if (!rateLimitEnabled) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        int limit = 0;
        String bucket = null;
        if (path.startsWith("/api/auth/")) {
            limit = 45;
            bucket = "auth";
        } else if (path.startsWith("/api/ai/")) {
            limit = 60;
            bucket = "ai";
        } else if (path.startsWith("/api/") && !"/api/health".equals(path)) {
            limit = 200;
            bucket = "api";
        }

        if (limit > 0) {
            long nowMinute = System.currentTimeMillis() / 60000L;
            if (counters.size() > 1000) {
                counters.entrySet().removeIf(entry -> entry.getValue().minute < nowMinute - 1);
            }
            String key = getClientIp(request) + ":" + bucket;
            WindowCounter wc = counters.compute(key, (k, existing) -> {
                if (existing == null || existing.minute != nowMinute) {
                    return new WindowCounter(nowMinute);
                }
                return existing;
            });
            if (wc.count.incrementAndGet() > limit) {
                response.setStatus(429);
                response.setHeader("Retry-After", "60");
                response.setContentType("application/json");
                response.getWriter().write("{\"status\":429,\"error\":\"Too Many Requests\",\"message\":\"Rate limit exceeded. Please wait a minute and try again.\"}");
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private String getClientIp(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        if (fwd != null && !fwd.isBlank()) {
            return fwd.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }

    private static final class WindowCounter {
        final long minute;
        final AtomicInteger count = new AtomicInteger(0);
        WindowCounter(long minute) { this.minute = minute; }
    }
}
