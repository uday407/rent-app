package com.rentapp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rentapp.entity.User;
import com.rentapp.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class FeatureUpgradeIntegrationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private String getAdminToken() throws Exception {
        if (!userRepository.existsByEmail("upgrade-admin@test.com")) {
            userRepository.save(User.builder()
                    .fullName("Upgrade Admin")
                    .email("upgrade-admin@test.com")
                    .password(passwordEncoder.encode("admin123"))
                    .role(User.Role.ADMIN)
                    .status(User.UserStatus.ACTIVE)
                    .build());
        }
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"upgrade-admin@test.com\",\"password\":\"admin123\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void customizedRegistrationPaymentGatewayAndAiFlows() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.database").value("UP"));

        String adminToken = getAdminToken();

        // 1. Landlord registers with customized business & UPI details
        MvcResult landlordReg = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Custom Owner\",\"email\":\"custom-owner@test.com\",\"password\":\"password123\",\"role\":\"LANDLORD\",\"phone\":\"9876543210\",\"city\":\"Bengaluru\",\"area\":\"Indiranagar\",\"businessName\":\"Indira CoLive\",\"upiId\":\"indira@okicici\",\"kycIdType\":\"PAN\",\"kycIdLast4\":\"4321\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.city").value("Bengaluru"))
                .andExpect(jsonPath("$.upiId").value("indira@okicici"))
                .andReturn();
        String landlordToken = objectMapper.readTree(landlordReg.getResponse().getContentAsString()).get("token").asText();

        // 2. Tenant registers with full customized preferences + optional Aadhaar, languages, facing & region
        MvcResult tenantReg = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Custom Tenant\",\"email\":\"custom-tenant@test.com\",\"password\":\"password123\",\"role\":\"TENANT\",\"phone\":\"9123456789\",\"city\":\"Bengaluru\",\"area\":\"Indiranagar\",\"gender\":\"FEMALE\",\"budgetMin\":8000,\"budgetMax\":12000,\"foodPreference\":\"VEG\",\"sleepSchedule\":\"EARLY_RISER\",\"cleanlinessLevel\":\"VERY_CLEAN\",\"workFromHome\":true,\"aadhaarLast4\":\"7421\",\"languagesSpoken\":\"Telugu, Hindi, English\",\"homeState\":\"Andhra Pradesh\",\"roommateRegionPreference\":\"Andhra Pradesh\",\"preferredFacing\":\"EAST\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.city").value("Bengaluru"))
                .andExpect(jsonPath("$.aadhaarStatus").value("SUBMITTED"))
                .andExpect(jsonPath("$.languagesSpoken").value("Telugu, Hindi, English"))
                .andExpect(jsonPath("$.profileCompleted").value(true))
                .andReturn();
        JsonNode tenantRegNode = objectMapper.readTree(tenantReg.getResponse().getContentAsString());
        String tenantToken = tenantRegNode.get("token").asText();
        long tenantId = tenantRegNode.get("userId").asLong();

        // Verify Admin can mark Tenant's Aadhaar VERIFIED
        mockMvc.perform(patch("/api/admin/users/" + tenantId + "/verify-aadhaar")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("status", "VERIFIED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.aadhaarStatus").value("VERIFIED"));

        // Verify Tenant's UserPreference was automatically saved from registration
        mockMvc.perform(get("/api/preferences/me")
                        .header("Authorization", "Bearer " + tenantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.preferredCity").value("Bengaluru"))
                .andExpect(jsonPath("$.preferredArea").value("Indiranagar"))
                .andExpect(jsonPath("$.foodPreference").value("VEG"))
                .andExpect(jsonPath("$.languagesSpoken").value("Telugu, Hindi, English"))
                .andExpect(jsonPath("$.homeState").value("Andhra Pradesh"))
                .andExpect(jsonPath("$.preferredFacing").value("EAST"));

        // Verify profile customization update endpoint
        mockMvc.perform(put("/api/profile/me")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"bio\":\"Updated customized bio\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bio").value("Updated customized bio"));

        // 2b. Field Agent registers with customized serviceAreas + Tenant2 registers for Roommate matching
        MvcResult agentReg = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Custom Agent\",\"email\":\"custom-agent@test.com\",\"password\":\"password123\",\"role\":\"FIELD_AGENT\",\"phone\":\"9000111222\",\"city\":\"Bengaluru\",\"area\":\"Indiranagar\",\"serviceAreas\":\"Indiranagar, Koramangala\",\"emergencyContactName\":\"Supervisor\",\"emergencyContactPhone\":\"9000111000\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.serviceAreas").value("Indiranagar, Koramangala"))
                .andReturn();
        JsonNode agentRegNode = objectMapper.readTree(agentReg.getResponse().getContentAsString());
        String agentToken = agentRegNode.get("token").asText();
        long agentId = agentRegNode.get("userId").asLong();

        MvcResult tenant2Reg = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Roomie Two\",\"email\":\"roomie2@test.com\",\"password\":\"password123\",\"role\":\"TENANT\",\"phone\":\"9123456700\",\"city\":\"Bengaluru\",\"area\":\"Indiranagar\",\"budgetMin\":8500,\"budgetMax\":12500,\"foodPreference\":\"VEG\",\"sleepSchedule\":\"EARLY_RISER\",\"cleanlinessLevel\":\"VERY_CLEAN\",\"languagesSpoken\":\"Telugu, English\",\"homeState\":\"Andhra Pradesh\",\"preferredFacing\":\"EAST\"}"))
                .andExpect(status().isOk())
                .andReturn();
        long tenant2Id = objectMapper.readTree(tenant2Reg.getResponse().getContentAsString()).get("userId").asLong();

        // 2c. Real multipart file upload + download verification
        MockMultipartFile sampleImg = new MockMultipartFile("file", "room-test.png", "image/png", new byte[]{1, 2, 3, 4});
        MvcResult uploadRes = mockMvc.perform(multipart("/api/media/upload")
                        .file(sampleImg)
                        .header("Authorization", "Bearer " + landlordToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.url").isNotEmpty())
                .andReturn();
        String uploadedUrl = objectMapper.readTree(uploadRes.getResponse().getContentAsString()).get("url").asText();

        mockMvc.perform(get(uploadedUrl))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));

        // Reject unsafe upload types (e.g., HTML script upload)
        MockMultipartFile unsafeFile = new MockMultipartFile("file", "xss.html", "text/html", "<script>alert(1)</script>".getBytes());
        mockMvc.perform(multipart("/api/media/upload")
                        .file(unsafeFile)
                        .header("Authorization", "Bearer " + landlordToken))
                .andExpect(status().isBadRequest());

        // Reject unauthenticated/unsigned Razorpay webhook calls
        mockMvc.perform(post("/api/payments/webhook/razorpay")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"event\":\"payment.captured\"}"))
                .andExpect(status().isBadRequest());

        // 3. Create property -> room -> bed & approve (with East Facing, Girls Only, Google Maps coords, House/Room/Bed photos & items)
        MvcResult propRes = mockMvc.perform(post("/api/properties/create")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Indira Smart Stay\",\"addressLine\":\"12th Main\",\"city\":\"Bengaluru\",\"area\":\"Indiranagar\",\"latitude\":12.9784,\"longitude\":77.6408,\"amenities\":\"WiFi,AC,Gym\",\"furnishing\":\"FULLY_FURNISHED\",\"houseFacing\":\"EAST\",\"genderPreference\":\"GIRLS_ONLY\",\"foodPolicy\":\"MEALS_INCLUDED\",\"houseItems\":\"Fridge, Washing Machine, Water Purifier\",\"photoUrls\":\"/api/media/files/house1.jpg,/api/media/files/house2.jpg\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.houseFacing").value("EAST"))
                .andExpect(jsonPath("$.latitude").value(12.9784))
                .andExpect(jsonPath("$.longitude").value(77.6408))
                .andExpect(jsonPath("$.houseItems").value("Fridge, Washing Machine, Water Purifier"))
                .andReturn();
        long propId = objectMapper.readTree(propRes.getResponse().getContentAsString()).get("id").asLong();

        MvcResult roomRes = mockMvc.perform(post("/api/rooms/create")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"propertyId\":%d,\"roomNumber\":\"201\",\"totalBeds\":1,\"roomType\":\"SINGLE\",\"includedItems\":\"AC, Wardrobe, Balcony\",\"photoUrls\":\"/api/media/files/room1.jpg\"}", propId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.includedItems").value("AC, Wardrobe, Balcony"))
                .andReturn();
        long roomId = objectMapper.readTree(roomRes.getResponse().getContentAsString()).get("id").asLong();

        MvcResult bedRes = mockMvc.perform(post("/api/beds/create")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"roomId\":%d,\"bedNumber\":\"B-201\",\"monthlyRent\":10000,\"depositAmount\":20000,\"includedItems\":\"Mattress, Pillow, Locker\",\"photoUrl\":\"/api/media/files/bed1.jpg\"}", roomId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.includedItems").value("Mattress, Pillow, Locker"))
                .andExpect(jsonPath("$.photoUrl").value("/api/media/files/bed1.jpg"))
                .andReturn();
        long bedId = objectMapper.readTree(bedRes.getResponse().getContentAsString()).get("id").asLong();

        // Test PATCH media-items endpoints on Property, Room, and Bed
        mockMvc.perform(patch("/api/properties/" + propId + "/media-items")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"coverPhotoUrl\":\"%s\",\"photoUrls\":\"%s\",\"houseItems\":\"Fridge, Washing Machine, Water Purifier, WiFi Router\"}", uploadedUrl, uploadedUrl)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.coverPhotoUrl").value(uploadedUrl));

        mockMvc.perform(patch("/api/rooms/" + roomId + "/media-items")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"photoUrls\":\"%s\",\"includedItems\":\"AC, Wardrobe, Balcony, Study Table\"}", uploadedUrl)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoUrls").value(uploadedUrl));

        mockMvc.perform(patch("/api/beds/" + bedId + "/media-items")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"photoUrl\":\"%s\",\"includedItems\":\"Mattress, Pillow, Locker, Study Lamp\"}", uploadedUrl)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoUrl").value(uploadedUrl));

        // Field Agent verifies property with uploaded verification photo
        mockMvc.perform(post("/api/properties/" + propId + "/verify")
                        .header("Authorization", "Bearer " + agentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"addressVerified\":true,\"amenitiesVerified\":true,\"roomCountVerified\":true,\"verificationNotes\":\"All rooms & items verified\",\"photoUrl\":\"%s\"}", uploadedUrl)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VERIFIED"));

        mockMvc.perform(patch("/api/properties/" + propId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("status", "APPROVED"))
                .andExpect(status().isOk());

        // Filter by houseFacing=EAST & genderPreference=GIRLS_ONLY
        mockMvc.perform(get("/api/properties/search")
                        .param("houseFacing", "EAST")
                        .param("genderPreference", "GIRLS_ONLY"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Indira Smart Stay"));

        // 4. Tenant holds bed and pays deposit via Hybrid Payment Gateway
        MvcResult holdRes = mockMvc.perform(post("/api/bookings/hold/" + bedId)
                        .header("Authorization", "Bearer " + tenantToken))
                .andExpect(status().isOk())
                .andReturn();
        long bookingId = objectMapper.readTree(holdRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/payments/config")
                        .header("Authorization", "Bearer " + tenantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("HYBRID"));

        MvcResult orderRes = mockMvc.perform(post("/api/payments/orders")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"purpose\":\"BOOKING_DEPOSIT\",\"referenceId\":%d}", bookingId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.payeeUpiId").value("indira@okicici"))
                .andExpect(jsonPath("$.gatewayMode").value("SIMULATED_GATEWAY"))
                .andReturn();
        String orderId = objectMapper.readTree(orderRes.getResponse().getContentAsString()).get("orderId").asText();

        mockMvc.perform(post("/api/payments/verify")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"orderId\":\"%s\",\"paymentMethod\":\"UPI\",\"payerDetail\":\"tenant@okicici\"}", orderId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUCCESS"))
                .andExpect(jsonPath("$.receiptNumber").isNotEmpty());

        // Confirm booking transitioned to CONFIRMED + depositPaid = true
        mockMvc.perform(get("/api/bookings/my")
                        .header("Authorization", "Bearer " + tenantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("CONFIRMED"))
                .andExpect(jsonPath("$[0].depositPaid").value(true));

        // 5. Move-in creates Lease + Rent invoice: first pay small ₹10 sample via Direct PhonePe/UPI QR + UTR approval, then pay remaining ₹9990 via Gateway
        mockMvc.perform(post("/api/bookings/" + bookingId + "/move-in")
                        .header("Authorization", "Bearer " + landlordToken))
                .andExpect(status().isOk());

        MvcResult leasesRes = mockMvc.perform(get("/api/leases/my")
                        .header("Authorization", "Bearer " + tenantToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode leaseNode = objectMapper.readTree(leasesRes.getResponse().getContentAsString()).get(0);
        long leaseId = leaseNode.get("id").asLong();
        long rentPaymentId = leaseNode.get("payments").get(0).get("id").asLong();

        // 5a. Small ₹10 sample Direct UPI payment -> generates upi://pay link -> submit UTR -> Landlord approves -> Rent status PARTIAL
        MvcResult sampleOrderRes = mockMvc.perform(post("/api/payments/orders")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"purpose\":\"RENT_PAYMENT\",\"referenceId\":%d,\"amount\":10,\"preferredGateway\":\"DIRECT_UPI\"}", rentPaymentId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.upiIntentUrl").isNotEmpty())
                .andReturn();
        String sampleOrderId = objectMapper.readTree(sampleOrderRes.getResponse().getContentAsString()).get("orderId").asText();

        MvcResult directSubmitRes = mockMvc.perform(post("/api/payments/direct-upi/submit")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"orderId\":\"%s\",\"utrNumber\":\"432198765432\",\"payerUpiId\":\"tenant@ybl\"}", sampleOrderId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING_VERIFICATION"))
                .andReturn();
        long directTxId = objectMapper.readTree(directSubmitRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/payments/" + directTxId + "/approve-direct-upi")
                        .header("Authorization", "Bearer " + landlordToken)
                        .param("approve", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUCCESS"));

        mockMvc.perform(get("/api/rent/my")
                        .header("Authorization", "Bearer " + tenantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("PARTIAL"))
                .andExpect(jsonPath("$[0].pendingAmount").value(9990.0));

        // 5b. Pay remaining ₹9990 via Gateway
        MvcResult rentOrderRes = mockMvc.perform(post("/api/payments/orders")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"purpose\":\"RENT_PAYMENT\",\"referenceId\":%d,\"amount\":9990}", rentPaymentId)))
                .andExpect(status().isOk())
                .andReturn();
        String rentOrderId = objectMapper.readTree(rentOrderRes.getResponse().getContentAsString()).get("orderId").asText();

        mockMvc.perform(post("/api/payments/verify")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"orderId\":\"%s\",\"paymentMethod\":\"CARD\",\"payerDetail\":\"Card •••• 4242\",\"otp\":\"1234\"}", rentOrderId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUCCESS"));

        mockMvc.perform(get("/api/payments/landlord-history")
                        .header("Authorization", "Bearer " + landlordToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));

        // 6. AI Endpoints: Smart Search, Rent Estimate, Maintenance Triage, Chatbot
        MvcResult aiSearchRes = mockMvc.perform(post("/api/ai/smart-search")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"query\":\"furnished room in bengaluru under 12000 with wifi\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].property.name").value("Indira Smart Stay"))
                .andReturn();
        JsonNode aiSearchNode = objectMapper.readTree(aiSearchRes.getResponse().getContentAsString());
        assertThat(aiSearchNode.get("results").get(0).get("matchScore").asInt()).isGreaterThan(60);

        mockMvc.perform(post("/api/ai/rent-estimate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"city\":\"Bengaluru\",\"area\":\"Indiranagar\",\"propertyType\":\"CO_LIVING\",\"furnishing\":\"FULLY_FURNISHED\",\"roomType\":\"SINGLE\",\"amenities\":\"WiFi,AC\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recommendedRent").isNumber());

        mockMvc.perform(post("/api/ai/triage-maintenance")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Sparking switchboard\",\"description\":\"Bathroom switch sparking with smoke\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recommendedCategory").value("ELECTRICAL"))
                .andExpect(jsonPath("$.recommendedPriority").value("URGENT"));

        mockMvc.perform(post("/api/ai/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"Find furnished rooms in Bengaluru\",\"language\":\"te\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reply").isNotEmpty());

        mockMvc.perform(post("/api/ai/compare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"propertyIds\":[%d]}", propId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bestValuePropertyId").value(propId))
                .andExpect(jsonPath("$.bestValuePropertyName").value("Indira Smart Stay"))
                .andExpect(jsonPath("$.aiVerdict").isNotEmpty());

        // 7. Visits, Audit Media, Maintenance full lifecycle (with photo), Roommate AI Insight, Disputes, Notifications, Admin Stats
        MvcResult visitRes = mockMvc.perform(post("/api/visits/request")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"propertyId\":%d,\"preferredDate\":\"2026-12-10\",\"preferredSlot\":\"11:00 AM - 12:00 PM\",\"notes\":\"Want to see East facing room\"}", propId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REQUESTED"))
                .andReturn();
        long visitId = objectMapper.readTree(visitRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/visits/" + visitId + "/status")
                        .header("Authorization", "Bearer " + landlordToken)
                        .param("status", "CONFIRMED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        mockMvc.perform(post("/api/audit/media")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"bookingId\":%d,\"photoType\":\"MOVE_IN\",\"photoUrl\":\"%s\",\"description\":\"Room walls and bed clean at move-in\"}", bookingId, uploadedUrl)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoType").value("MOVE_IN"));

        mockMvc.perform(get("/api/audit/media/booking/" + bookingId)
                        .header("Authorization", "Bearer " + landlordToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].photoUrl").value(uploadedUrl));

        // Maintenance create with photo -> assign -> resolve -> close
        MvcResult ticketRes = mockMvc.perform(post("/api/maintenance/create")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"propertyId\":%d,\"bedId\":%d,\"title\":\"Switchboard Spark\",\"description\":\"Bathroom switch sparking\",\"category\":\"ELECTRICAL\",\"priority\":\"URGENT\",\"photoUrl\":\"%s\"}", propId, bedId, uploadedUrl)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoUrl").value(uploadedUrl))
                .andReturn();
        long ticketId = objectMapper.readTree(ticketRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/maintenance/" + ticketId + "/assign/" + agentId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        mockMvc.perform(patch("/api/maintenance/" + ticketId + "/resolve")
                        .header("Authorization", "Bearer " + agentToken)
                        .param("resolutionNotes", "Replaced switchboard safely"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));

        mockMvc.perform(patch("/api/maintenance/" + ticketId + "/close")
                        .header("Authorization", "Bearer " + tenantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CLOSED"));

        // Roommate matching + AI insight
        mockMvc.perform(get("/api/roommates/matches")
                        .header("Authorization", "Bearer " + tenantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].aadhaarStatus").isNotEmpty())
                .andExpect(jsonPath("$[0].languagesSpoken").value("Telugu, English"));

        mockMvc.perform(post("/api/ai/roommate-insight")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"targetUserId\":%d}", tenant2Id)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.icebreaker").isNotEmpty());

        // Dispute raise & Admin resolve + Notifications + Admin dashboard
        MvcResult disputeRes = mockMvc.perform(post("/api/disputes/create")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"bookingId\":%d,\"title\":\"Painting deduction check\",\"description\":\"Wall was clean in audit photo\",\"disputedAmount\":1500}", bookingId)))
                .andExpect(status().isOk())
                .andReturn();
        long disputeId = objectMapper.readTree(disputeRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/disputes/" + disputeId + "/resolve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED_TENANT_FAVOR\",\"adminResolutionNotes\":\"Verified move-in photo\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED_TENANT_FAVOR"));

        mockMvc.perform(get("/api/notifications/my")
                        .header("Authorization", "Bearer " + tenantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isNotEmpty());

        mockMvc.perform(patch("/api/notifications/read-all")
                        .header("Authorization", "Bearer " + tenantToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/dashboard")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").isNumber());

        // Admin Safe Photo Moderation (Listing Add/Remove with required reason + AuditMedia soft-hide/restore)
        mockMvc.perform(post("/api/admin/media/listing/add")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"targetType\":\"PROPERTY_GALLERY\",\"targetId\":%d,\"photoUrl\":\"%s\",\"reason\":\"Verified entrance photo\"}", propId, uploadedUrl)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoUrls").value(org.hamcrest.Matchers.containsString(uploadedUrl)));

        // Removing without reason must be rejected
        mockMvc.perform(post("/api/admin/media/listing/remove")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"targetType\":\"PROPERTY_GALLERY\",\"targetId\":%d,\"photoUrl\":\"%s\"}", propId, uploadedUrl)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/admin/media/listing/remove")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"targetType\":\"PROPERTY_GALLERY\",\"targetId\":%d,\"photoUrl\":\"%s\",\"reason\":\"Blurry exterior photo\"}", propId, uploadedUrl)))
                .andExpect(status().isOk());

        MvcResult auditListRes = mockMvc.perform(get("/api/admin/media/audit")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        long auditMediaId = objectMapper.readTree(auditListRes.getResponse().getContentAsString()).get(0).get("id").asLong();

        mockMvc.perform(patch("/api/admin/media/audit/" + auditMediaId + "/moderate")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"hidden\":true,\"reason\":\"Contains personal reflection\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hiddenByAdmin").value(true));

        // Evidence preserved: restored cleanly
        mockMvc.perform(patch("/api/admin/media/audit/" + auditMediaId + "/moderate")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"hidden\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hiddenByAdmin").value(false));

        // Permanent delete requires a reason, and succeeds once no dispute is OPEN
        mockMvc.perform(delete("/api/admin/media/audit/" + auditMediaId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        mockMvc.perform(delete("/api/admin/media/audit/" + auditMediaId)
                        .header("Authorization", "Bearer " + adminToken)
                        .param("reason", "Resolved booking sample photo cleanup"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/audit-logs")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isNotEmpty());

        // Password management: change-password, admin reset-password, and forgot-password guard
        mockMvc.perform(post("/api/profile/change-password")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"wrongpass\",\"newPassword\":\"newpass123\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/profile/change-password")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"password123\",\"newPassword\":\"newpass123\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"custom-tenant@test.com\",\"password\":\"newpass123\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/admin/users/" + tenantId + "/reset-password")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"adminset99\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"custom-tenant@test.com\",\"password\":\"adminset99\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"custom-tenant@test.com\"}"))
                .andExpect(status().isBadRequest());

        // Property Pause/Resume & Safe Delete check
        mockMvc.perform(patch("/api/properties/" + propId + "/toggle-active")
                        .header("Authorization", "Bearer " + landlordToken)
                        .param("active", "false"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("INACTIVE"));

        mockMvc.perform(patch("/api/properties/" + propId + "/toggle-active")
                        .header("Authorization", "Bearer " + landlordToken)
                        .param("active", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        // 4 New Features verification: Bed/Lease Rent Increase, Bulk Rent Invoices + Overdue/Unpaid tracking, Direct Support Chat
        mockMvc.perform(patch("/api/beds/" + bedId + "/pricing")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"monthlyRent\":11500,\"depositAmount\":22000,\"updateActiveLease\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.monthlyRent").value(11500));

        mockMvc.perform(patch("/api/leases/" + leaseId + "/revise-rent")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"monthlyRent\":12000,\"reason\":\"Annual revision\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.monthlyRent").value(12000));

        mockMvc.perform(post("/api/rent/generate-bulk")
                        .header("Authorization", "Bearer " + landlordToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"billingMonth\":\"February 2027\",\"dueDate\":\"2027-02-05\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.createdCount").value(1))
                .andExpect(jsonPath("$.skippedCount").value(0));

        mockMvc.perform(get("/api/rent/landlord")
                        .header("Authorization", "Bearer " + landlordToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].billingMonth").value("February 2027"))
                .andExpect(jsonPath("$[0].amountDue").value(12000))
                .andExpect(jsonPath("$[0].leaseUnpaidCount").value(1));

        // Direct 2-way Admin Support Chat (Tenant <-> Admin)
        mockMvc.perform(post("/api/support/my")
                        .header("Authorization", "Bearer " + tenantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"Hello Admin, please check my February rent invoice\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.senderRole").value("TENANT"));

        mockMvc.perform(get("/api/support/threads")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].userId").value(tenantId))
                .andExpect(jsonPath("$[0].unreadCount").value(1));

        mockMvc.perform(post("/api/support/threads/" + tenantId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"Hi! Verified your February invoice, everything looks good.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.senderRole").value("ADMIN"));

        mockMvc.perform(get("/api/support/my")
                        .header("Authorization", "Bearer " + tenantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        // Admin Create User + Phone Number Login + Profile Self-Service Change Email + Admin Update Email
        MvcResult adminCreatedRes = mockMvc.perform(post("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Ramesh Field\",\"email\":\"ramesh-field@test.com\",\"phone\":\"9988776655\",\"password\":\"ramesh123\",\"role\":\"FIELD_AGENT\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ramesh-field@test.com"))
                .andReturn();
        long createdUserId = objectMapper.readTree(adminCreatedRes.getResponse().getContentAsString()).get("id").asLong();

        // Phone number login works with 10-digit phone or +91 prefix
        MvcResult phoneLoginRes = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"+91 9988776655\",\"password\":\"ramesh123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ramesh-field@test.com"))
                .andReturn();
        String rameshToken = objectMapper.readTree(phoneLoginRes.getResponse().getContentAsString()).get("token").asText();

        // Self-service Profile Change Email returns a fresh working JWT token
        MvcResult changedEmailRes = mockMvc.perform(post("/api/profile/change-email")
                        .header("Authorization", "Bearer " + rameshToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"ramesh123\",\"newEmail\":\"ramesh.new@test.com\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ramesh.new@test.com"))
                .andReturn();
        String rameshNewToken = objectMapper.readTree(changedEmailRes.getResponse().getContentAsString()).get("token").asText();

        mockMvc.perform(get("/api/profile/me")
                        .header("Authorization", "Bearer " + rameshNewToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ramesh.new@test.com"));

        // Admin updates user email directly
        mockMvc.perform(patch("/api/admin/users/" + createdUserId + "/email")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newEmail\":\"ramesh.admin@test.com\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ramesh.admin@test.com"));

        // Login works with Admin-updated email
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ramesh.admin@test.com\",\"password\":\"ramesh123\"}"))
                .andExpect(status().isOk());

        // Property with booking/lease history cannot be hard deleted
        mockMvc.perform(delete("/api/properties/" + propId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());
    }
}
