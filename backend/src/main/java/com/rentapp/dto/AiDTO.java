package com.rentapp.dto;

import com.rentapp.dto.PropertyDTO;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

public class AiDTO {

    @Data
    public static class SmartSearchRequest {
        private String query;
        private String city;
        private BigDecimal maxRent;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RankedProperty {
        private PropertyDTO.Response property;
        private int matchScore;
        private String fairPriceTag; // GREAT_DEAL, FAIR_PRICE, PREMIUM
        private List<String> matchReasons;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SmartSearchResponse {
        private String aiSummary;
        private String engine; // GEMINI, OPENAI, or SMART_LOCAL_AI
        private String extractedCity;
        private String extractedArea;
        private BigDecimal extractedMaxRent;
        private String extractedFurnishing;
        private List<RankedProperty> results;
    }

    @Data
    public static class RentEstimateRequest {
        private String city;
        private String area;
        private String propertyType;
        private String furnishing;
        private String roomType;
        private String amenities;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RentEstimateResponse {
        private BigDecimal suggestedMinRent;
        private BigDecimal suggestedMaxRent;
        private BigDecimal recommendedRent;
        private BigDecimal recommendedDeposit;
        private String marketPosition;
        private String reasoning;
        private String engine;
    }

    @Data
    public static class TriageRequest {
        private String title;
        private String description;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TriageResponse {
        private String recommendedCategory;
        private String recommendedPriority;
        private String estimatedFixTime;
        private String quickTip;
        private String engine;
    }

    @Data
    public static class RoommateInsightRequest {
        private Long targetUserId;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RoommateInsightResponse {
        private String summary;
        private String icebreaker;
        private String engine;
    }

    @Data
    public static class ChatRequest {
        private String message;
        private String language; // en, te, hi, kn, ta
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ChatResponse {
        private String reply;
        private List<String> quickPrompts;
        private String engine;
    }

    @Data
    public static class CompareRequest {
        private List<Long> propertyIds;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CompareResponse {
        private List<PropertyDTO.Response> properties;
        private Long bestValuePropertyId;
        private String bestValuePropertyName;
        private String aiVerdict;
        private String engine;
    }
}
