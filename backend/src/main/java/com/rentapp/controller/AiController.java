package com.rentapp.controller;

import com.rentapp.dto.AiDTO;
import com.rentapp.service.AiService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiController {

    private final AiService aiService;

    @PostMapping("/smart-search")
    public ResponseEntity<AiDTO.SmartSearchResponse> smartSearch(
            @RequestBody AiDTO.SmartSearchRequest request,
            Authentication auth) {
        String email = auth != null ? auth.getName() : null;
        return ResponseEntity.ok(aiService.smartSearch(request, email));
    }

    @PostMapping("/rent-estimate")
    public ResponseEntity<AiDTO.RentEstimateResponse> estimateRent(@RequestBody AiDTO.RentEstimateRequest request) {
        return ResponseEntity.ok(aiService.estimateRent(request));
    }

    @PostMapping("/triage-maintenance")
    public ResponseEntity<AiDTO.TriageResponse> triageMaintenance(@RequestBody AiDTO.TriageRequest request) {
        return ResponseEntity.ok(aiService.triageMaintenance(request));
    }

    @PostMapping("/roommate-insight")
    public ResponseEntity<AiDTO.RoommateInsightResponse> roommateInsight(
            @RequestBody AiDTO.RoommateInsightRequest request,
            Authentication auth) {
        return ResponseEntity.ok(aiService.roommateInsight(request.getTargetUserId(), auth.getName()));
    }

    @PostMapping("/chat")
    public ResponseEntity<AiDTO.ChatResponse> chat(
            @RequestBody AiDTO.ChatRequest request,
            Authentication auth) {
        String email = auth != null ? auth.getName() : null;
        return ResponseEntity.ok(aiService.chat(request, email));
    }

    @PostMapping("/compare")
    public ResponseEntity<AiDTO.CompareResponse> compare(@RequestBody AiDTO.CompareRequest request) {
        return ResponseEntity.ok(aiService.compareProperties(request));
    }
}
