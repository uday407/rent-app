package com.rentapp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rentapp.entity.Bed;
import com.rentapp.entity.Booking;
import com.rentapp.repository.BedRepository;
import com.rentapp.repository.BookingRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import com.rentapp.entity.User;
import com.rentapp.repository.UserRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RentAppIntegrationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private BedRepository bedRepository;

    private String registerAndGetToken(String name, String email, String role) throws Exception {
        String body = String.format(
                "{\"fullName\":\"%s\",\"email\":\"%s\",\"password\":\"password123\",\"role\":\"%s\",\"phone\":\"9999999999\"}",
                name, email, role);
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    private String createAdminAndGetToken(String email) throws Exception {
        if (!userRepository.existsByEmail(email)) {
            userRepository.save(User.builder()
                    .fullName("Test Admin")
                    .email(email)
                    .password(passwordEncoder.encode("admin123"))
                    .role(User.Role.ADMIN)
                    .status(User.UserStatus.ACTIVE)
                    .build());
        }
        String body = String.format("{\"email\":\"%s\",\"password\":\"admin123\"}", email);
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void endToEndRentalJourneyAndSecurityChecks() throws Exception {
        // 1. Public registration must block ADMIN self-registration
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Hacker\",\"email\":\"hacker@test.com\",\"password\":\"pass123\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isBadRequest());

        String adminToken = createAdminAndGetToken("admin@test.com");
        String landlordToken = registerAndGetToken("Owner One", "owner@test.com", "LANDLORD");
        String agentToken = registerAndGetToken("Agent One", "agent@test.com", "FIELD_AGENT");
        String tenant1Token = registerAndGetToken("Tenant One", "t1@test.com", "TENANT");
        String tenant2Token = registerAndGetToken("Tenant Two", "t2@test.com", "TENANT");

        // 2. Tenant cannot access Admin dashboard or create Property
        mockMvc.perform(get("/api/admin/dashboard")
                        .header("Authorization", "Bearer " + tenant1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/properties/create")
                        .header("Authorization", "Bearer " + tenant1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Fake\",\"addressLine\":\"Addr\",\"city\":\"Hyd\",\"area\":\"Hafeezpet\"}"))
                .andExpect(status().isForbidden());

        // 3. Landlord creates property -> Room -> Bed
        MvcResult propRes = mockMvc.perform(post("/api/properties/create")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Green Nest\",\"addressLine\":\"Plot 12\",\"city\":\"Hyderabad\",\"area\":\"Hafeezpet\",\"amenities\":\"WiFi,AC\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING_VERIFICATION"))
                .andReturn();
        long propId = objectMapper.readTree(propRes.getResponse().getContentAsString()).get("id").asLong();

        // Unapproved property must NOT appear in public search
        mockMvc.perform(get("/api/properties/search").param("area", "Hafeezpet"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        MvcResult roomRes = mockMvc.perform(post("/api/rooms/create")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"propertyId\":%d,\"roomNumber\":\"101\",\"totalBeds\":2,\"roomType\":\"SHARED\"}", propId)))
                .andExpect(status().isOk())
                .andReturn();
        long roomId = objectMapper.readTree(roomRes.getResponse().getContentAsString()).get("id").asLong();

        MvcResult bedRes = mockMvc.perform(post("/api/beds/create")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"roomId\":%d,\"bedNumber\":\"B-101-A\",\"monthlyRent\":8000,\"depositAmount\":16000}", roomId)))
                .andExpect(status().isOk())
                .andReturn();
        long bedId = objectMapper.readTree(bedRes.getResponse().getContentAsString()).get("id").asLong();

        // 4. Field Agent verifies property -> VERIFIED
        mockMvc.perform(post("/api/properties/" + propId + "/verify")
                        .header("Authorization", "Bearer " + agentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"addressVerified\":true,\"amenitiesVerified\":true,\"roomCountVerified\":true,\"verificationNotes\":\"All good\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VERIFIED"));

        // 5. Admin approves property -> APPROVED -> Appears in public search!
        mockMvc.perform(patch("/api/properties/" + propId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("status", "APPROVED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        mockMvc.perform(get("/api/properties/search").param("area", "Hafeezpet"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Green Nest"))
                .andExpect(jsonPath("$[0].availableBeds").value(1));

        // 6. Double-booking prevention: Tenant 1 holds bed, Tenant 2 is blocked!
        MvcResult holdRes = mockMvc.perform(post("/api/bookings/hold/" + bedId)
                        .header("Authorization", "Bearer " + tenant1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("HOLD"))
                .andReturn();
        long bookingId = objectMapper.readTree(holdRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/bookings/hold/" + bedId)
                        .header("Authorization", "Bearer " + tenant2Token))
                .andExpect(status().isBadRequest());

        // Tenant 2 cannot confirm Tenant 1's booking
        mockMvc.perform(post("/api/bookings/" + bookingId + "/confirm")
                        .header("Authorization", "Bearer " + tenant2Token))
                .andExpect(status().isBadRequest());

        // Tenant 1 confirms booking
        mockMvc.perform(post("/api/bookings/" + bookingId + "/confirm")
                        .header("Authorization", "Bearer " + tenant1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        // 7. Field Agent marks Move-In -> Bed OCCUPIED + Lease & RentPayment auto-created
        mockMvc.perform(post("/api/bookings/" + bookingId + "/move-in")
                        .header("Authorization", "Bearer " + agentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.bedStatus").value("OCCUPIED"));

        MvcResult leasesRes = mockMvc.perform(get("/api/leases/my")
                        .header("Authorization", "Bearer " + tenant1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("ACTIVE"))
                .andReturn();
        JsonNode leaseNode = objectMapper.readTree(leasesRes.getResponse().getContentAsString()).get(0);
        long leaseId = leaseNode.get("id").asLong();
        long paymentId = leaseNode.get("payments").get(0).get("id").asLong();

        // 8. Partial + Full Rent Payment
        mockMvc.perform(post("/api/rent/" + paymentId + "/pay")
                        .header("Authorization", "Bearer " + tenant1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amountPaid\":5000,\"paymentMethod\":\"UPI\",\"transactionId\":\"UPI123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PARTIAL"))
                .andExpect(jsonPath("$.pendingAmount").value(3000.0));

        mockMvc.perform(post("/api/rent/" + paymentId + "/pay")
                        .header("Authorization", "Bearer " + tenant1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amountPaid\":3000,\"paymentMethod\":\"UPI\",\"transactionId\":\"UPI124\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAID"))
                .andExpect(jsonPath("$.pendingAmount").value(0));

        // 9. Notice period submission
        String futureDate = LocalDate.now().plusDays(30).toString();
        mockMvc.perform(post("/api/leases/" + leaseId + "/notice")
                        .header("Authorization", "Bearer " + tenant1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expectedMoveOutDate\":\"" + futureDate + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("NOTICE_PERIOD"));

        // 10. Roommate Matching + Connect + Chat
        mockMvc.perform(put("/api/preferences/me")
                        .header("Authorization", "Bearer " + tenant1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"budgetMin\":7000,\"budgetMax\":9000,\"preferredCity\":\"Hyderabad\",\"preferredArea\":\"Hafeezpet\",\"foodPreference\":\"VEG\",\"sleepSchedule\":\"EARLY_RISER\",\"smoker\":false,\"cleanlinessLevel\":\"VERY_CLEAN\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/preferences/me")
                        .header("Authorization", "Bearer " + tenant2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"budgetMin\":7500,\"budgetMax\":9500,\"preferredCity\":\"Hyderabad\",\"preferredArea\":\"Hafeezpet\",\"foodPreference\":\"VEG\",\"sleepSchedule\":\"EARLY_RISER\",\"smoker\":false,\"cleanlinessLevel\":\"VERY_CLEAN\"}"))
                .andExpect(status().isOk());

        MvcResult matchesRes = mockMvc.perform(get("/api/roommates/matches")
                        .header("Authorization", "Bearer " + tenant1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].compatibilityScore").value(100))
                .andReturn();
        long tenant2Id = objectMapper.readTree(matchesRes.getResponse().getContentAsString()).get(0).get("userId").asLong();

        MvcResult connRes = mockMvc.perform(post("/api/roommates/connect")
                        .header("Authorization", "Bearer " + tenant1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"receiverId\":%d,\"introMessage\":\"Hi, looking in Hafeezpet!\"}", tenant2Id)))
                .andExpect(status().isOk())
                .andReturn();
        long connId = objectMapper.readTree(connRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/roommates/connect/" + connId)
                        .header("Authorization", "Bearer " + tenant2Token)
                        .param("status", "ACCEPTED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));

        mockMvc.perform(post("/api/roommates/chat/" + connId)
                        .header("Authorization", "Bearer " + tenant1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Hello! Shall we visit Green Nest?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").value("Hello! Shall we visit Green Nest?"));

        // 11. Maintenance workflow
        MvcResult ticketRes = mockMvc.perform(post("/api/maintenance/create")
                        .header("Authorization", "Bearer " + tenant1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"propertyId\":%d,\"bedId\":%d,\"title\":\"Fan Noise\",\"description\":\"Ceiling fan rattling\",\"category\":\"ELECTRICAL\",\"priority\":\"HIGH\"}", propId, bedId)))
                .andExpect(status().isOk())
                .andReturn();
        long ticketId = objectMapper.readTree(ticketRes.getResponse().getContentAsString()).get("id").asLong();

        Long agentId = userRepository.findByEmail("agent@test.com").orElseThrow().getId();
        mockMvc.perform(patch("/api/maintenance/" + ticketId + "/assign/" + agentId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        mockMvc.perform(patch("/api/maintenance/" + ticketId + "/resolve")
                        .header("Authorization", "Bearer " + agentToken)
                        .param("resolutionNotes", "Replaced capacitor"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));

        // 12. Admin users DTO must never expose password hash
        MvcResult usersRes = mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(usersRes.getResponse().getContentAsString()).doesNotContain("password");

        // 13. Move-out completes lease and frees bed
        mockMvc.perform(post("/api/bookings/" + bookingId + "/move-out")
                        .header("Authorization", "Bearer " + agentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.bedStatus").value("AVAILABLE"));

        // 14. Verify expired hold cleanup works
        MvcResult secondHold = mockMvc.perform(post("/api/bookings/hold/" + bedId)
                        .header("Authorization", "Bearer " + tenant2Token))
                .andExpect(status().isOk())
                .andReturn();
        long secondBookingId = objectMapper.readTree(secondHold.getResponse().getContentAsString()).get("id").asLong();
        Booking b = bookingRepository.findById(secondBookingId).orElseThrow();
        b.setHoldExpiresAt(LocalDateTime.now().minusMinutes(1));
        bookingRepository.save(b);
        Bed bed = bedRepository.findById(bedId).orElseThrow();
        bed.setHoldExpiresAt(LocalDateTime.now().minusMinutes(1));
        bedRepository.save(bed);

        mockMvc.perform(post("/api/bookings/" + secondBookingId + "/confirm")
                        .header("Authorization", "Bearer " + tenant2Token))
                .andExpect(status().isBadRequest());
        assertThat(bedRepository.findById(bedId).orElseThrow().getStatus()).isEqualTo(Bed.BedStatus.AVAILABLE);
    }
}
