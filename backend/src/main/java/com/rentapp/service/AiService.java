package com.rentapp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rentapp.dto.AiDTO;
import com.rentapp.dto.PropertyDTO;
import com.rentapp.entity.*;
import com.rentapp.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AiService {

    private final PropertyService propertyService;
    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final BookingRepository bookingRepository;
    private final RentPaymentRepository rentPaymentRepository;
    private final ObjectMapper objectMapper;

    @Value("${app.ai.provider:AUTO}")
    private String aiProvider;

    @Value("${app.ai.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${app.ai.gemini.model:gemini-2.0-flash}")
    private String geminiModel;

    @Value("${app.ai.openai.api-key:}")
    private String openaiApiKey;

    @Value("${app.ai.openai.model:gpt-4o-mini}")
    private String openaiModel;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    private static final List<String> KNOWN_CITIES = List.of(
            "hyderabad", "bengaluru", "bangalore", "chennai", "pune", "mumbai", "delhi", "noida", "gurgaon", "visakhapatnam", "vijayawada"
    );

    private static final List<String> KNOWN_KEYWORDS = List.of(
            "wifi", "ac", "washing", "fridge", "parking", "gym", "metro", "veg", "quiet", "clean", "furnished", "semi", "single", "shared", "studio", "pg", "hostel", "balcony", "security", "power"
    );

    @Transactional(readOnly = true)
    public AiDTO.SmartSearchResponse smartSearch(AiDTO.SmartSearchRequest req, String userEmail) {
        String rawQuery = req.getQuery() != null ? req.getQuery().trim() : "";
        String lower = rawQuery.toLowerCase();

        // Extract intent from natural language query
        String extractedCity = req.getCity() != null && !req.getCity().isBlank() ? req.getCity().trim() : null;
        if (extractedCity == null) {
            for (String c : KNOWN_CITIES) {
                if (lower.contains(c)) {
                    extractedCity = capitalize(c.equals("bangalore") ? "bengaluru" : c);
                    break;
                }
            }
        }

        BigDecimal extractedMaxRent = req.getMaxRent();
        if (extractedMaxRent == null) {
            Matcher m = Pattern.compile("(?:under|below|max|less than|upto|up to|budget|around|rs\\.?|₹)\\s*(\\d{4,6})").matcher(lower);
            if (m.find()) {
                extractedMaxRent = new BigDecimal(m.group(1));
            } else {
                Matcher mK = Pattern.compile("(\\d{1,2})\\s*k\\b").matcher(lower);
                if (mK.find()) {
                    extractedMaxRent = new BigDecimal(mK.group(1)).multiply(BigDecimal.valueOf(1000));
                }
            }
        }

        String extractedFurnishing = null;
        if (lower.contains("fully furnished") || lower.contains("furnished")) {
            extractedFurnishing = "FULLY_FURNISHED";
        } else if (lower.contains("semi")) {
            extractedFurnishing = "SEMI_FURNISHED";
        } else if (lower.contains("unfurnished")) {
            extractedFurnishing = "UNFURNISHED";
        }

        UserPreference userPref = null;
        User loggedUser = null;
        if (userEmail != null) {
            loggedUser = userRepository.findByEmail(userEmail).orElse(null);
            if (loggedUser != null) {
                userPref = preferenceRepository.findByUser(loggedUser).orElse(null);
                if (extractedCity == null && userPref != null && userPref.getPreferredCity() != null) {
                    extractedCity = userPref.getPreferredCity();
                } else if (extractedCity == null && loggedUser.getCity() != null) {
                    extractedCity = loggedUser.getCity();
                }
                if (extractedMaxRent == null && userPref != null && userPref.getBudgetMax() != null) {
                    extractedMaxRent = userPref.getBudgetMax();
                }
            }
        }

        List<PropertyDTO.Response> allApproved = propertyService.searchProperties(null, null, null, null, null, false);
        BigDecimal avgRent = computeAverageRent(allApproved);

        String extractedArea = null;
        Set<String> knownAreas = allApproved.stream()
                .map(PropertyDTO.Response::getArea)
                .filter(Objects::nonNull)
                .map(String::trim)
                .collect(Collectors.toSet());
        for (String area : knownAreas) {
            if (lower.contains(area.toLowerCase())) {
                extractedArea = area;
                break;
            }
        }
        if (extractedArea == null && userPref != null && userPref.getPreferredArea() != null && rawQuery.isBlank()) {
            extractedArea = userPref.getPreferredArea();
        }

        final String finalCity = extractedCity;
        final String finalArea = extractedArea;
        final BigDecimal finalMaxRent = extractedMaxRent;
        final String finalFurnishing = extractedFurnishing;
        final UserPreference finalPref = userPref;

        List<AiDTO.RankedProperty> ranked = allApproved.stream()
                .map(prop -> scoreProperty(prop, lower, finalCity, finalArea, finalMaxRent, finalFurnishing, finalPref, avgRent))
                .sorted(Comparator.comparingInt(AiDTO.RankedProperty::getMatchScore).reversed())
                .collect(Collectors.toList());

        String localSummary = buildSearchSummary(rawQuery, ranked, finalCity, finalArea, finalMaxRent);
        LlmResult llm = tryExternalLlm(
                "You are an Indian rental marketplace AI. Summarize in 2 concise friendly sentences why these properties match the user's request. " +
                "Query: '" + rawQuery + "'. Matched count: " + ranked.size() + ". Top listing: " +
                (ranked.isEmpty() ? "None" : ranked.get(0).getProperty().getName() + " in " + ranked.get(0).getProperty().getArea() + " from ₹" + ranked.get(0).getProperty().getMinRent())
        );

        return AiDTO.SmartSearchResponse.builder()
                .aiSummary(llm.text != null ? llm.text : localSummary)
                .engine(llm.engine)
                .extractedCity(extractedCity)
                .extractedArea(extractedArea)
                .extractedMaxRent(extractedMaxRent)
                .extractedFurnishing(extractedFurnishing)
                .results(ranked)
                .build();
    }

    @Transactional(readOnly = true)
    public AiDTO.RentEstimateResponse estimateRent(AiDTO.RentEstimateRequest req) {
        List<PropertyDTO.Response> approved = propertyService.searchProperties(req.getCity(), null, null, null, null, false);
        BigDecimal comparableAvg = computeAverageRent(approved);

        BigDecimal base = comparableAvg.compareTo(BigDecimal.ZERO) > 0 ? comparableAvg : BigDecimal.valueOf(8000);
        if ("CO_LIVING".equalsIgnoreCase(req.getPropertyType()) || "STUDIO".equalsIgnoreCase(req.getPropertyType())) {
            base = base.multiply(BigDecimal.valueOf(1.22));
        } else if ("PG_HOSTEL".equalsIgnoreCase(req.getPropertyType())) {
            base = base.multiply(BigDecimal.valueOf(0.88));
        }
        if ("FULLY_FURNISHED".equalsIgnoreCase(req.getFurnishing())) {
            base = base.multiply(BigDecimal.valueOf(1.12));
        } else if ("UNFURNISHED".equalsIgnoreCase(req.getFurnishing())) {
            base = base.multiply(BigDecimal.valueOf(0.80));
        }
        if ("SINGLE".equalsIgnoreCase(req.getRoomType())) {
            base = base.multiply(BigDecimal.valueOf(1.30));
        }

        String amenitiesLower = req.getAmenities() != null ? req.getAmenities().toLowerCase() : "";
        int premiumCount = 0;
        for (String kw : List.of("ac", "wifi", "gym", "balcony", "washing", "fridge", "meals", "parking")) {
            if (amenitiesLower.contains(kw)) premiumCount++;
        }
        base = base.add(BigDecimal.valueOf(premiumCount * 250L));

        BigDecimal recommended = base.divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100));
        BigDecimal minRent = recommended.multiply(BigDecimal.valueOf(0.88)).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100));
        BigDecimal maxRent = recommended.multiply(BigDecimal.valueOf(1.12)).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100));
        BigDecimal deposit = recommended.multiply(BigDecimal.valueOf(2));

        String cityLabel = req.getCity() != null && !req.getCity().isBlank() ? req.getCity() : "your city";
        String reasoning = String.format(
                "Based on %d verified listings in %s, %s setup, and %d key amenities detected, ₹%s/bed sits in the sweet spot for fast occupancy.",
                approved.size(), cityLabel,
                req.getFurnishing() != null ? req.getFurnishing().replace('_', ' ').toLowerCase() : "standard",
                premiumCount, recommended
        );

        LlmResult llm = tryExternalLlm(
                "Give a 1-sentence pricing tip for an Indian rental bed in " + cityLabel + " (" + req.getArea() + ") with recommended rent ₹" + recommended + "/month."
        );

        return AiDTO.RentEstimateResponse.builder()
                .suggestedMinRent(minRent)
                .suggestedMaxRent(maxRent)
                .recommendedRent(recommended)
                .recommendedDeposit(deposit)
                .marketPosition("COMPETITIVE_SWEET_SPOT")
                .reasoning(llm.text != null ? llm.text : reasoning)
                .engine(llm.engine)
                .build();
    }

    public AiDTO.TriageResponse triageMaintenance(AiDTO.TriageRequest req) {
        String text = ((req.getTitle() != null ? req.getTitle() : "") + " " +
                (req.getDescription() != null ? req.getDescription() : "")).toLowerCase();

        String category = "OTHER";
        String priority = "MEDIUM";
        String fixTime = "24–48 hours";
        String tip = "Take a clear photo of the issue so the field agent arrives with the right tools.";

        if (containsAny(text, "spark", "shock", "short circuit", "power", "electric", "switch", "socket", "wire", "fan", "light", "geyser", "mcb")) {
            category = "ELECTRICAL";
            tip = "Keep the affected switch/MCB turned OFF until the technician inspects it.";
        } else if (containsAny(text, "water", "leak", "pipe", "tap", "sink", "bathroom", "flush", "drain")) {
            category = "PLUMBING";
            tip = "Turn off the local angle valve under the sink/tank if water is dripping.";
        } else if (containsAny(text, "ac", "cooling", "air condition", "fridge", "refrigerator", "heater")) {
            category = "AC_COOLING";
            tip = "Check if the stabilizer or remote timer was accidentally reset before the visit.";
        } else if (containsAny(text, "wifi", "internet", "router", "network", "broadband", "speed")) {
            category = "INTERNET";
            tip = "Restart the router for 30 seconds and note whether the LOS/Internet LED is red.";
        } else if (containsAny(text, "bed", "chair", "table", "cupboard", "door", "lock", "hinge", "mattress", "wardrobe")) {
            category = "FURNITURE";
            tip = "Mention the exact bed/room number so carpenter parts can be brought along.";
        } else if (containsAny(text, "clean", "dust", "garbage", "pest", "cockroach", "housekeeping")) {
            category = "CLEANING";
            tip = "Select a preferred housekeeping slot in the description for faster service.";
        }

        if (containsAny(text, "spark", "shock", "short circuit", "flood", "burst", "broken lock", "urgent", "emergency", "smoke", "no water")) {
            priority = "URGENT";
            fixTime = "2–4 hours (Priority dispatch)";
        } else if (containsAny(text, "leak", "not working", "no wifi", "hot", "cannot", "stuck")) {
            priority = "HIGH";
            fixTime = "6–12 hours";
        } else if (containsAny(text, "minor", "slow", "squeak", "paint")) {
            priority = "LOW";
            fixTime = "48–72 hours";
        }

        return AiDTO.TriageResponse.builder()
                .recommendedCategory(category)
                .recommendedPriority(priority)
                .estimatedFixTime(fixTime)
                .quickTip(tip)
                .engine("SMART_LOCAL_AI")
                .build();
    }

    @Transactional(readOnly = true)
    public AiDTO.RoommateInsightResponse roommateInsight(Long targetUserId, String myEmail) {
        User me = userRepository.findByEmail(myEmail).orElse(null);
        User target = userRepository.findById(targetUserId).orElse(null);
        if (me == null || target == null) {
            return AiDTO.RoommateInsightResponse.builder()
                    .summary("Connect to discover shared lifestyle habits and housing preferences.")
                    .icebreaker("Hi! Saw your profile on Roommate Match — are you still looking for a place?")
                    .engine("SMART_LOCAL_AI")
                    .build();
        }
        UserPreference myPref = preferenceRepository.findByUser(me).orElse(null);
        UserPreference theirPref = preferenceRepository.findByUser(target).orElse(null);

        List<String> shared = new ArrayList<>();
        if (myPref != null && theirPref != null) {
            if (myPref.getFoodPreference() == theirPref.getFoodPreference()) shared.add(theirPref.getFoodPreference().name() + " diet");
            if (myPref.getSleepSchedule() == theirPref.getSleepSchedule()) shared.add(theirPref.getSleepSchedule().name().replace('_', ' ').toLowerCase());
            if (myPref.getCleanlinessLevel() == theirPref.getCleanlinessLevel()) shared.add(theirPref.getCleanlinessLevel().name().replace('_', ' ').toLowerCase() + " habits");
            if (Objects.equals(myPref.getSmoker(), theirPref.getSmoker()) && !Boolean.TRUE.equals(myPref.getSmoker())) shared.add("non-smoking preference");
        }
        String sharedText = shared.isEmpty() ? "complementary daily schedules" : String.join(", ", shared);
        String area = target.getPreferredLocation() != null ? target.getPreferredLocation() : (theirPref != null ? theirPref.getPreferredArea() : "your preferred area");

        String localSummary = target.getFullName() + " aligns well with you on " + sharedText
                + (area != null ? " around " + area : "") + ".";
        String localIcebreaker = "Hey " + target.getFullName().split(" ")[0]
                + "! We seem to share " + sharedText + (area != null ? " and are looking around " + area : "")
                + ". Want to check out a flat together?";

        LlmResult llm = tryExternalLlm(
                "Write a friendly 1-sentence roommate intro message from " + me.getFullName() + " to " + target.getFullName()
                        + " mentioning " + sharedText + (area != null ? " in " + area : "") + "."
        );

        return AiDTO.RoommateInsightResponse.builder()
                .summary(localSummary)
                .icebreaker(llm.text != null ? llm.text : localIcebreaker)
                .engine(llm.engine)
                .build();
    }

    @Transactional(readOnly = true)
    public AiDTO.ChatResponse chat(AiDTO.ChatRequest req, String userEmail) {
        String msg = req.getMessage() != null ? req.getMessage().trim() : "";
        String lower = msg.toLowerCase();

        List<PropertyDTO.Response> approved = propertyService.searchProperties(null, null, null, null, null, false);
        long totalAvailBeds = approved.stream().mapToLong(p -> p.getAvailableBeds() != null ? p.getAvailableBeds() : 0).sum();

        User user = userEmail != null ? userRepository.findByEmail(userEmail).orElse(null) : null;
        String lang = req.getLanguage() != null ? req.getLanguage().toLowerCase() : "en";
        String greeting;
        if ("te".equals(lang)) {
            greeting = user != null ? "నమస్తే " + user.getFullName().split(" ")[0] + "! " : "నమస్తే! ";
        } else if ("hi".equals(lang)) {
            greeting = user != null ? "नमस्ते " + user.getFullName().split(" ")[0] + "! " : "नमस्ते! ";
        } else {
            greeting = user != null ? "Hi " + user.getFullName().split(" ")[0] + "! " : "Hi! ";
        }

        StringBuilder context = new StringBuilder();
        context.append("Verified properties: ").append(approved.size()).append(", Available beds: ").append(totalAvailBeds).append(". ");
        approved.stream().limit(4).forEach(p ->
                context.append(p.getName()).append(" (").append(p.getArea()).append(", ").append(p.getCity())
                        .append(", from ₹").append(p.getMinRent()).append(", ").append(p.getAvailableBeds()).append(" beds free); ")
        );

        String langInstruction = switch (lang) {
            case "te" -> " Reply in clear Telugu script (simple conversational Telugu).";
            case "hi" -> " Reply in clear Hindi (Devanagari).";
            case "kn" -> " Reply in clear Kannada.";
            case "ta" -> " Reply in clear Tamil.";
            default -> "";
        };

        LlmResult llm = tryExternalLlm(
                "You are the AI Rental Concierge for Roommate Match, an Indian verified PG & shared flat platform. " +
                "Features: 15-min bed hold, Field Agent verification, Move-in/Move-out photo audit for fair deposit return, " +
                "Hybrid UPI/PhonePe QR/Razorpay rent & deposit checkout, Smart Roommate Matching. Context: " + context +
                " User asked: '" + msg + "'. Reply helpfully in 2-4 concise sentences." + langInstruction
        );

        String reply;
        if (llm.text != null) {
            reply = llm.text;
        } else if (containsAny(lower, "available", "room", "bed", "flat", "pg", "recommend", "find", "hyderabad", "bangalore", "bengaluru", "under", "rent")) {
            List<PropertyDTO.Response> top = smartSearch(new AiDTO.SmartSearchRequest() {{ setQuery(msg); }}, userEmail)
                    .getResults().stream().map(AiDTO.RankedProperty::getProperty).limit(3).collect(Collectors.toList());
            if (top.isEmpty()) {
                reply = greeting + "Currently there are " + approved.size() + " verified properties with " + totalAvailBeds + " available beds. Try searching with a different area or higher budget!";
            } else {
                String list = top.stream()
                        .map(p -> "• " + p.getName() + " (" + p.getArea() + ", " + p.getCity() + ") — from ₹" + p.getMinRent() + "/mo (" + p.getAvailableBeds() + " beds free)")
                        .collect(Collectors.joining("\n"));
                reply = greeting + "Here are top verified matches for you:\n" + list + "\nTip: Use the AI Smart Search bar above to rank all properties by your lifestyle!";
            }
        } else if (containsAny(lower, "pay", "upi", "razorpay", "card", "deposit", "receipt")) {
            reply = greeting + "You can pay rent invoices and security deposits directly using our Checkout Gateway (UPI QR/ID, Cards, NetBanking, or Razorpay). Instant digital receipts are saved in your Payment History!";
        } else if (containsAny(lower, "hold", "book", "15", "confirm")) {
            reply = greeting + "When you click 'Hold Bed', that bed is locked exclusively for you for 15 minutes. You can either confirm immediately or pay the security deposit via UPI/Card to auto-confirm!";
        } else if (containsAny(lower, "notice", "vacate", "move out", "refund", "audit")) {
            reply = greeting + "You can submit a vacate notice anytime from the 'Leases, Rent & Notice' tab. Upload move-in & move-out photos under 'Audit Photos' for 100% transparent deposit settlement.";
        } else if (containsAny(lower, "roommate", "match", "chat")) {
            reply = greeting + "Open 'Roommate Match & Chat' to see compatibility scores based on your budget, sleep schedule, food preference, and cleanliness—plus AI icebreakers before you connect!";
        } else {
            reply = greeting + "We currently have " + approved.size() + " verified properties and " + totalAvailBeds
                    + " beds ready to book. Ask me to find rooms under a budget, explain deposit audits, or help with UPI/Razorpay payments!";
        }

        return AiDTO.ChatResponse.builder()
                .reply(reply)
                .quickPrompts(List.of(
                        "Find furnished rooms under ₹9,500",
                        "How does 15-min bed hold & deposit work?",
                        "How do UPI / Razorpay payments work?",
                        "How do Move-In/Move-Out photo audits protect my deposit?"
                ))
                .engine(llm.engine)
                .build();
    }

    @Transactional(readOnly = true)
    public AiDTO.CompareResponse compareProperties(AiDTO.CompareRequest req) {
        List<Long> ids = req.getPropertyIds() != null ? req.getPropertyIds() : List.of();
        List<PropertyDTO.Response> props = ids.stream()
                .distinct()
                .limit(3)
                .map(propertyService::getPropertyDetails)
                .collect(Collectors.toList());

        if (props.isEmpty()) {
            return AiDTO.CompareResponse.builder()
                    .properties(List.of())
                    .aiVerdict("Select 2 or 3 properties to compare side-by-side.")
                    .engine("SMART_LOCAL_AI")
                    .build();
        }

        PropertyDTO.Response best = props.stream()
                .max(Comparator.comparingInt(p -> {
                    int val = 0;
                    if (p.getAvailableBeds() != null && p.getAvailableBeds() > 0) val += 25;
                    if (p.getMinRent() != null) val += Math.max(0, 40 - p.getMinRent().intValue() / 400);
                    if (p.getHouseItems() != null && !p.getHouseItems().isBlank()) val += p.getHouseItems().split(",").length * 2;
                    if ("FULLY_FURNISHED".equalsIgnoreCase(p.getFurnishing())) val += 10;
                    return val;
                }))
                .orElse(props.get(0));

        String localVerdict = best.getName() + " in " + best.getArea() + " stands out for value"
                + (best.getMinRent() != null ? " (starting ₹" + best.getMinRent() + "/mo)" : "")
                + (best.getAvailableBeds() != null ? " with " + best.getAvailableBeds() + " available bed(s)" : "")
                + (best.getHouseItems() != null ? " and included items (" + best.getHouseItems() + ")" : "") + ".";

        LlmResult llm = tryExternalLlm(
                "Compare these rental properties concisely in 2 sentences and declare the best value pick: " +
                        props.stream().map(p -> p.getName() + " (" + p.getArea() + ", ₹" + p.getMinRent() + ", " + p.getFurnishing() + ", items: " + p.getHouseItems() + ")").collect(Collectors.joining(" vs "))
        );

        return AiDTO.CompareResponse.builder()
                .properties(props)
                .bestValuePropertyId(best.getId())
                .bestValuePropertyName(best.getName())
                .aiVerdict(llm.text != null ? llm.text : localVerdict)
                .engine(llm.engine)
                .build();
    }

    private AiDTO.RankedProperty scoreProperty(
            PropertyDTO.Response p, String lowerQuery,
            String targetCity, String targetArea, BigDecimal maxRent, String targetFurnishing,
            UserPreference pref, BigDecimal avgRent) {

        int score = 55;
        List<String> reasons = new ArrayList<>();

        if (p.getAvailableBeds() != null && p.getAvailableBeds() > 0) {
            score += 10;
            reasons.add(p.getAvailableBeds() + " bed(s) ready now");
        } else {
            score -= 20;
        }

        if (targetCity != null && p.getCity() != null && p.getCity().toLowerCase().contains(targetCity.toLowerCase())) {
            score += 12;
            reasons.add("Matches city " + p.getCity());
        }
        if (targetArea != null && p.getArea() != null && p.getArea().toLowerCase().contains(targetArea.toLowerCase())) {
            score += 14;
            reasons.add("In preferred area " + p.getArea());
        }

        if (maxRent != null && p.getMinRent() != null) {
            if (p.getMinRent().compareTo(maxRent) <= 0) {
                score += 12;
                reasons.add("Within ₹" + maxRent + " budget");
            } else {
                score -= 18;
            }
        }

        if (targetFurnishing != null && targetFurnishing.equalsIgnoreCase(p.getFurnishing())) {
            score += 7;
            reasons.add(p.getFurnishing().replace('_', ' ').toLowerCase());
        }

        String haystack = ((p.getName() != null ? p.getName() : "") + " " +
                (p.getDescription() != null ? p.getDescription() : "") + " " +
                (p.getAmenities() != null ? p.getAmenities() : "") + " " +
                (p.getHouseRules() != null ? p.getHouseRules() : "")).toLowerCase();

        for (String kw : KNOWN_KEYWORDS) {
            if (lowerQuery.contains(kw) && haystack.contains(kw)) {
                score += 4;
                reasons.add("Has " + kw.toUpperCase());
            }
        }

        if (pref != null && pref.getFoodPreference() == UserPreference.FoodPreference.VEG && haystack.contains("veg")) {
            score += 5;
            reasons.add("Matches VEG preference");
        }

        // House facing alignment (Vastu / directional preference)
        String propFacing = p.getHouseFacing();
        String wantedFacing = null;
        if (lowerQuery.contains("north east") || lowerQuery.contains("north-east")) wantedFacing = "NORTH_EAST";
        else if (lowerQuery.contains("east")) wantedFacing = "EAST";
        else if (lowerQuery.contains("north")) wantedFacing = "NORTH";
        else if (lowerQuery.contains("west")) wantedFacing = "WEST";
        else if (lowerQuery.contains("south")) wantedFacing = "SOUTH";
        else if (pref != null && pref.getPreferredFacing() != null && !"ANY".equalsIgnoreCase(pref.getPreferredFacing())) {
            wantedFacing = pref.getPreferredFacing();
        }
        if (wantedFacing != null && propFacing != null && propFacing.equalsIgnoreCase(wantedFacing)) {
            score += 10;
            reasons.add(propFacing.replace('_', ' ') + " Facing");
        }

        // Boys/Girls/Co-Ed query hints
        if ((lowerQuery.contains("girls") || lowerQuery.contains("women") || lowerQuery.contains("ladies"))
                && "GIRLS_ONLY".equalsIgnoreCase(p.getGenderPreference())) {
            score += 10;
            reasons.add("Girls Only");
        } else if ((lowerQuery.contains("boys") || lowerQuery.contains("men"))
                && "BOYS_ONLY".equalsIgnoreCase(p.getGenderPreference())) {
            score += 10;
            reasons.add("Boys Only");
        }

        String fairPriceTag = "FAIR_PRICE";
        if (p.getMinRent() != null && avgRent.compareTo(BigDecimal.ZERO) > 0) {
            if (p.getMinRent().compareTo(avgRent.multiply(BigDecimal.valueOf(0.90))) <= 0) {
                fairPriceTag = "GREAT_DEAL";
                reasons.add("Great value vs market avg");
            } else if (p.getMinRent().compareTo(avgRent.multiply(BigDecimal.valueOf(1.15))) >= 0) {
                fairPriceTag = "PREMIUM";
            }
        }

        score = Math.max(15, Math.min(99, score));
        if (reasons.isEmpty()) reasons.add("Field-agent verified property");

        return AiDTO.RankedProperty.builder()
                .property(p)
                .matchScore(score)
                .fairPriceTag(fairPriceTag)
                .matchReasons(reasons.stream().distinct().limit(4).collect(Collectors.toList()))
                .build();
    }

    private BigDecimal computeAverageRent(List<PropertyDTO.Response> props) {
        List<BigDecimal> rents = props.stream()
                .map(PropertyDTO.Response::getMinRent)
                .filter(Objects::nonNull)
                .collect(Collectors.toList());
        if (rents.isEmpty()) return BigDecimal.valueOf(8500);
        BigDecimal sum = rents.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.divide(BigDecimal.valueOf(rents.size()), 0, RoundingMode.HALF_UP);
    }

    private String buildSearchSummary(String query, List<AiDTO.RankedProperty> ranked, String city, String area, BigDecimal maxRent) {
        if (ranked.isEmpty()) {
            return "No verified listings matched right now. Try broadening your city or budget.";
        }
        AiDTO.RankedProperty top = ranked.get(0);
        StringBuilder sb = new StringBuilder();
        if (query != null && !query.isBlank()) {
            sb.append("AI parsed your request");
            if (city != null) sb.append(" • City: ").append(city);
            if (area != null) sb.append(" • Area: ").append(area);
            if (maxRent != null) sb.append(" • Max ₹").append(maxRent);
            sb.append(". ");
        } else {
            sb.append("Personalized AI ranking ready. ");
        }
        sb.append("Top match: ").append(top.getProperty().getName())
                .append(" (").append(top.getMatchScore()).append("% match, from ₹").append(top.getProperty().getMinRent()).append("/mo).");
        return sb.toString();
    }

    private LlmResult tryExternalLlm(String prompt) {
        if ("LOCAL".equalsIgnoreCase(aiProvider)) {
            return new LlmResult(null, "SMART_LOCAL_AI");
        }
        boolean preferGemini = "AUTO".equalsIgnoreCase(aiProvider) || "GEMINI".equalsIgnoreCase(aiProvider);
        if (preferGemini && geminiApiKey != null && !geminiApiKey.isBlank()) {
            String out = callGemini(prompt);
            if (out != null) return new LlmResult(out, "GEMINI");
        }
        boolean preferOpenAi = "AUTO".equalsIgnoreCase(aiProvider) || "OPENAI".equalsIgnoreCase(aiProvider);
        if (preferOpenAi && openaiApiKey != null && !openaiApiKey.isBlank()) {
            String out = callOpenAi(prompt);
            if (out != null) return new LlmResult(out, "OPENAI");
        }
        return new LlmResult(null, "SMART_LOCAL_AI");
    }

    private String callGemini(String prompt) {
        try {
            String url = "https://generativelanguage.googleapis.com/v1beta/models/" + geminiModel + ":generateContent?key=" + geminiApiKey;
            String body = objectMapper.writeValueAsString(Map.of(
                    "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))
            ));
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(10))
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() >= 200 && res.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(res.body());
                return root.path("candidates").get(0).path("content").path("parts").get(0).path("text").asText(null);
            }
        } catch (Exception e) {
            log.warn("Gemini fallback to local AI: {}", e.getMessage());
        }
        return null;
    }

    private String callOpenAi(String prompt) {
        try {
            String body = objectMapper.writeValueAsString(Map.of(
                    "model", openaiModel,
                    "messages", List.of(Map.of("role", "user", "content", prompt)),
                    "max_tokens", 180
            ));
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.openai.com/v1/chat/completions"))
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + openaiApiKey)
                    .timeout(Duration.ofSeconds(10))
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() >= 200 && res.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(res.body());
                return root.path("choices").get(0).path("message").path("content").asText(null);
            }
        } catch (Exception e) {
            log.warn("OpenAI fallback to local AI: {}", e.getMessage());
        }
        return null;
    }

    private boolean containsAny(String text, String... keywords) {
        for (String k : keywords) {
            if (text.contains(k)) return true;
        }
        return false;
    }

    private String capitalize(String s) {
        if (s == null || s.isEmpty()) return s;
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private record LlmResult(String text, String engine) {}
}
