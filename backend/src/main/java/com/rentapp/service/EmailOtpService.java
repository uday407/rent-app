package com.rentapp.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rentapp.exception.BadRequestException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;

/**
 * Sends transactional OTP verification emails over HTTPS using Brevo or Resend
 * (works on Render free tier without blocked SMTP ports).
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class EmailOtpService {

    private final ObjectMapper objectMapper;

    @Value("${app.mail.brevo-api-key:}")
    private String brevoApiKey;

    @Value("${app.mail.resend-api-key:}")
    private String resendApiKey;

    @Value("${app.mail.from-email:}")
    private String fromEmail;

    @Value("${app.mail.from-name:Roommate Match}")
    private String fromName;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public boolean isConfigured() {
        return (!trimmed(brevoApiKey).isEmpty() && !trimmed(fromEmail).isEmpty())
                || !trimmed(resendApiKey).isEmpty();
    }

    public void sendPasswordResetOtp(String toEmail, String fullName, String otp) {
        String safeName = escapeHtml(fullName != null && !fullName.isBlank() ? fullName : "User");
        String safeOtp = escapeHtml(otp);
        String subject = "Roommate Match — Password Reset Code: " + otp;
        String html = "<div style='font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px'>"
                + "<h2 style='color:#1d4ed8;margin-top:0'>Roommate Match</h2>"
                + "<p>Hello <strong>" + safeName + "</strong>,</p>"
                + "<p>Use this 6-digit verification code to reset your password:</p>"
                + "<div style='font-size:28px;font-weight:800;letter-spacing:6px;background:#eff6ff;color:#1e3a8a;padding:14px;text-align:center;border-radius:8px;margin:16px 0'>"
                + safeOtp
                + "</div>"
                + "<p style='color:#475569;font-size:13px'>This code expires in <strong>10 minutes</strong>. If you did not request this, simply ignore this email.</p>"
                + "</div>";

        if (!trimmed(brevoApiKey).isEmpty() && !trimmed(fromEmail).isEmpty()) {
            sendViaBrevo(toEmail, safeName, subject, html);
            return;
        }
        if (!trimmed(resendApiKey).isEmpty()) {
            sendViaResend(toEmail, subject, html);
            return;
        }
        throw new BadRequestException("Email OTP is not enabled yet. Please ask Admin to reset your password.");
    }

    private void sendViaBrevo(String toEmail, String toName, String subject, String htmlContent) {
        try {
            String body = objectMapper.writeValueAsString(Map.of(
                    "sender", Map.of("name", trimmed(fromName).isEmpty() ? "Roommate Match" : trimmed(fromName), "email", trimmed(fromEmail)),
                    "to", List.of(Map.of("email", toEmail, "name", toName)),
                    "subject", subject,
                    "htmlContent", htmlContent
            ));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.brevo.com/v3/smtp/email"))
                    .header("accept", "application/json")
                    .header("content-type", "application/json")
                    .header("api-key", trimmed(brevoApiKey))
                    .timeout(Duration.ofSeconds(15))
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> res = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() < 200 || res.statusCode() >= 300) {
                log.error("Brevo OTP send failed HTTP {}: {}", res.statusCode(), res.body());
                throw new BadRequestException("Could not send verification email right now. Please try again or contact Admin.");
            }
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            log.error("Brevo OTP exception", e);
            throw new BadRequestException("Could not send verification email right now. Please try again or contact Admin.");
        }
    }

    private void sendViaResend(String toEmail, String subject, String htmlContent) {
        try {
            String senderEmail = trimmed(fromEmail).isEmpty() ? "onboarding@resend.dev" : trimmed(fromEmail);
            String senderName = trimmed(fromName).isEmpty() ? "Roommate Match" : trimmed(fromName);
            String body = objectMapper.writeValueAsString(Map.of(
                    "from", senderName + " <" + senderEmail + ">",
                    "to", List.of(toEmail),
                    "subject", subject,
                    "html", htmlContent
            ));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.resend.com/emails"))
                    .header("Authorization", "Bearer " + trimmed(resendApiKey))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(15))
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> res = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() < 200 || res.statusCode() >= 300) {
                log.error("Resend OTP send failed HTTP {}: {}", res.statusCode(), res.body());
                throw new BadRequestException("Could not send verification email right now. Please try again or contact Admin.");
            }
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            log.error("Resend OTP exception", e);
            throw new BadRequestException("Could not send verification email right now. Please try again or contact Admin.");
        }
    }

    private static String trimmed(String val) {
        return val == null ? "" : val.trim();
    }

    private static String escapeHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }
}
