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
 * Sends transactional OTP and payment receipt/alert emails over HTTPS using Brevo or Resend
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
        String safeName = escapeHtml(nonBlankOrDefault(fullName, "User"));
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

        sendHtmlEmail(toEmail, safeName, subject, html, true);
    }

    public void sendPaymentReceiptEmail(
            String toEmail,
            String tenantName,
            String receiptNumber,
            String orderId,
            String amount,
            String payeeName,
            String description,
            String method,
            String paymentRef,
            String statusLabel,
            String timestamp) {
        if (!isConfigured() || trimmed(toEmail).isEmpty()) {
            return;
        }
        String safeTenant = escapeHtml(nonBlankOrDefault(tenantName, "Tenant"));
        String safeReceipt = escapeHtml(nonBlankOrDefault(receiptNumber, orderId));
        String safeOrder = escapeHtml(nonBlankOrDefault(orderId, "—"));
        String safeAmount = escapeHtml(nonBlankOrDefault(amount, "0"));
        String safePayee = escapeHtml(nonBlankOrDefault(payeeName, "Property Owner"));
        String safeDesc = escapeHtml(nonBlankOrDefault(description, "Rental Payment"));
        String safeMethod = escapeHtml(nonBlankOrDefault(method, "UPI"));
        String safeRef = escapeHtml(nonBlankOrDefault(paymentRef, "—"));
        String safeStatus = escapeHtml(nonBlankOrDefault(statusLabel, "SUCCESS"));
        String safeTime = escapeHtml(nonBlankOrDefault(timestamp, ""));
        boolean isPending = safeStatus.contains("PENDING") || safeStatus.contains("REJECT");

        String accent = safeStatus.contains("REJECT") ? "#dc2626" : isPending ? "#d97706" : "#16a34a";
        String badgeBg = safeStatus.contains("REJECT") ? "#fee2e2" : isPending ? "#fef3c7" : "#dcfce7";
        String subject = isPending
                ? "Roommate Match — Payment Update (₹" + amount + " • " + safeReceipt + ")"
                : "Roommate Match — Payment Receipt ₹" + amount + " (" + safeReceipt + ")";

        String html = "<div style='font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;background:#ffffff'>"
                + "<div style='height:4px;background:linear-gradient(90deg,#ff9933,#1d4ed8,#138808)'></div>"
                + "<div style='background:#0f172a;color:#ffffff;padding:18px 22px'>"
                + "<div style='font-size:12px;color:#fde68a;font-weight:700'>ROOMMATE MATCH • OFFICIAL PAYMENT RECEIPT</div>"
                + "<div style='font-size:24px;font-weight:800;margin-top:4px'>₹" + safeAmount + "</div>"
                + "<div style='font-size:12.5px;color:#cbd5e1;margin-top:2px'>" + safeDesc + "</div>"
                + "</div>"
                + "<div style='padding:20px 22px;color:#1e293b;font-size:13.5px;line-height:1.6'>"
                + "<p style='margin-top:0'>Hello <strong>" + safeTenant + "</strong>,</p>"
                + "<p style='margin:0 0 14px'>Here is your digital payment summary &amp; receipt copy:</p>"
                + "<table style='width:100%;border-collapse:collapse;font-size:13px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px'>"
                + row("Receipt / Ref", "<strong>" + safeReceipt + "</strong>")
                + row("Status", "<span style='background:" + badgeBg + ";color:" + accent + ";padding:2px 8px;border-radius:12px;font-weight:700;font-size:11.5px'>" + safeStatus + "</span>")
                + row("Paid To", safePayee)
                + row("Payment Method", safeMethod)
                + row("UTR / Transaction ID", safeRef)
                + row("Order ID", safeOrder)
                + (safeTime.isEmpty() ? "" : row("Date &amp; Time", safeTime))
                + "</table>"
                + "<p style='margin:16px 0 0;color:#64748b;font-size:12px'>You can also print or save a PDF copy anytime from your Tenant Portal → Rent &amp; Invoices.</p>"
                + "</div></div>";

        sendHtmlEmail(toEmail, safeTenant, subject, html, false);
    }

    public void sendLandlordPaymentEmail(
            String toEmail,
            String landlordName,
            String tenantName,
            String receiptNumber,
            String amount,
            String description,
            String method,
            String paymentRef,
            boolean pendingVerification) {
        if (!isConfigured() || trimmed(toEmail).isEmpty()) {
            return;
        }
        String safeLandlord = escapeHtml(nonBlankOrDefault(landlordName, "Property Owner"));
        String safeTenant = escapeHtml(nonBlankOrDefault(tenantName, "Tenant"));
        String safeReceipt = escapeHtml(nonBlankOrDefault(receiptNumber, "—"));
        String safeAmount = escapeHtml(nonBlankOrDefault(amount, "0"));
        String safeDesc = escapeHtml(nonBlankOrDefault(description, "Rental Payment"));
        String safeMethod = escapeHtml(nonBlankOrDefault(method, "UPI"));
        String safeRef = escapeHtml(nonBlankOrDefault(paymentRef, "—"));

        String subject = pendingVerification
                ? "Action Required: Verify ₹" + amount + " Direct UPI from " + safeTenant + " (UTR: " + safeRef + ")"
                : "Roommate Match — Payment Received ₹" + amount + " from " + safeTenant;

        String actionNote = pendingVerification
                ? "<div style='background:#fffbeb;border:1px solid #fcd34d;color:#92400e;padding:12px;border-radius:8px;margin:14px 0;font-size:13px'>"
                + "<strong>⏳ Verification Needed:</strong> Please check your PhonePe/GPay/Bank app for UTR <strong>" + safeRef
                + "</strong> and click <strong>Verify &amp; Approve</strong> under Landlord Portal → Rent Records &amp; Invoices.</div>"
                : "<div style='background:#ecfdf5;border:1px solid #86efac;color:#166534;padding:12px;border-radius:8px;margin:14px 0;font-size:13px'>"
                + "<strong>✅ Confirmed:</strong> This payment has been recorded in your Rent Ledger.</div>";

        String html = "<div style='font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;background:#ffffff'>"
                + "<div style='height:4px;background:linear-gradient(90deg,#ff9933,#1d4ed8,#138808)'></div>"
                + "<div style='background:#312e81;color:#ffffff;padding:18px 22px'>"
                + "<div style='font-size:12px;color:#fde68a;font-weight:700'>ROOMMATE MATCH • LANDLORD PAYMENT ALERT</div>"
                + "<div style='font-size:22px;font-weight:800;margin-top:4px'>₹" + safeAmount + " from " + safeTenant + "</div>"
                + "</div>"
                + "<div style='padding:20px 22px;color:#1e293b;font-size:13.5px;line-height:1.6'>"
                + "<p style='margin-top:0'>Hello <strong>" + safeLandlord + "</strong>,</p>"
                + actionNote
                + "<table style='width:100%;border-collapse:collapse;font-size:13px;background:#f8fafc;border:1px solid #e2e8f0'>"
                + row("Tenant", safeTenant)
                + row("Amount", "<strong>₹" + safeAmount + "</strong>")
                + row("For", safeDesc)
                + row("Method", safeMethod)
                + row("UTR / Ref", safeRef)
                + row("Receipt / Order", safeReceipt)
                + "</table>"
                + "</div></div>";

        sendHtmlEmail(toEmail, safeLandlord, subject, html, false);
    }

    private static String row(String label, String val) {
        return "<tr><td style='padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;width:40%'>" + label + "</td>"
                + "<td style='padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a'>" + val + "</td></tr>";
    }

    private void sendHtmlEmail(String toEmail, String toName, String subject, String htmlContent, boolean throwOnError) {
        if (!trimmed(brevoApiKey).isEmpty() && !trimmed(fromEmail).isEmpty()) {
            sendViaBrevo(toEmail, toName, subject, htmlContent, throwOnError);
            return;
        }
        if (!trimmed(resendApiKey).isEmpty()) {
            sendViaResend(toEmail, subject, htmlContent, throwOnError);
            return;
        }
        if (throwOnError) {
            throw new BadRequestException("Email OTP is not enabled yet. Please ask Admin to reset your password.");
        }
    }

    private void sendViaBrevo(String toEmail, String toName, String subject, String htmlContent, boolean throwOnError) {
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
                log.error("Brevo email failed HTTP {} for {}: {}", res.statusCode(), toEmail, res.body());
                if (throwOnError) {
                    throw new BadRequestException("Could not send verification email right now. Please try again or contact Admin.");
                }
            } else {
                log.info("Brevo email sent to {} (HTTP {})", toEmail, res.statusCode());
            }
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            log.warn("Brevo email exception for {}: {}", toEmail, e.getMessage());
            if (throwOnError) {
                throw new BadRequestException("Could not send verification email right now. Please try again or contact Admin.");
            }
        }
    }

    private void sendViaResend(String toEmail, String subject, String htmlContent, boolean throwOnError) {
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
                log.warn("Resend email failed HTTP {} for {}: {}", res.statusCode(), toEmail, res.body());
                if (throwOnError) {
                    throw new BadRequestException("Could not send verification email right now. Please try again or contact Admin.");
                }
            }
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            log.warn("Resend email exception for {}: {}", toEmail, e.getMessage());
            if (throwOnError) {
                throw new BadRequestException("Could not send verification email right now. Please try again or contact Admin.");
            }
        }
    }

    private static String nonBlankOrDefault(String val, String fallback) {
        return (val == null || val.isBlank()) ? fallback : val.trim();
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
