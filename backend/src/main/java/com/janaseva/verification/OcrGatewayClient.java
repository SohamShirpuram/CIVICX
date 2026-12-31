package com.janaseva.verification;

import com.janaseva.auth.security.OutboundUrlValidator;
import com.janaseva.common.FeatureFlags;
import com.janaseva.common.ResilienceExecutor;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

/**
 * HTTP client for the independent Python FastAPI OCR & Document Intelligence microservice.
 * Fails safely to MANUAL_VERIFICATION_REQUIRED when OCR is disabled or unreachable.
 */
@Service
public class OcrGatewayClient {
    public record OcrAnalysisResult(
            String documentType,
            String predictedDocumentType,
            double classificationConfidence,
            String language,
            String ocrEngine,
            boolean engineAvailable,
            double qualityScore,
            List<String> qualityIssues,
            Map<String, Object> extractedFields,
            List<String> missingFields,
            List<String> validationErrors,
            boolean isExpired,
            boolean isDuplicateSubmission,
            List<String> fraudIndicators,
            String outcome,
            boolean requiresHumanReview,
            Map<String, String> citizenFeedback,
            String sha256Digest,
            String perceptualHash) {}

    public record ConsistencyResult(
            boolean consistent,
            List<String> inconsistencies,
            List<String> duplicatePairs,
            String outcome,
            boolean requiresHumanReview,
            Map<String, String> citizenFeedback) {}

    private final FeatureFlags flags;
    private final ResilienceExecutor breaker;
    private final String baseUrl;
    private final String serviceToken;
    private RestClient client;
    private boolean skipUrlCheckForTest = false;

    public OcrGatewayClient(
            FeatureFlags flags,
            Clock clock,
            @Value("${jana.ocr.base-url:${OCR_SERVICE_URL:}}") String baseUrl,
            @Value("${jana.ocr.service-token:${OCR_SERVICE_TOKEN:}}") String serviceToken,
            @Value("${jana.ocr.timeout-ms:15000}") int timeoutMs) {
        this.flags = flags;
        this.breaker = new ResilienceExecutor(3, 30_000, clock);
        this.baseUrl = baseUrl == null ? "" : baseUrl.strip().replaceAll("/+$", "");
        this.serviceToken = serviceToken == null ? "" : serviceToken.strip();
        var rf = new SimpleClientHttpRequestFactory();
        rf.setConnectTimeout(Duration.ofMillis(Math.min(timeoutMs, 5000)));
        rf.setReadTimeout(Duration.ofMillis(timeoutMs));
        this.client = RestClient.builder().requestFactory(rf).build();
    }

    public void setClientForTest(RestClient client) {
        this.client = client;
        this.skipUrlCheckForTest = true;
    }

    public OcrAnalysisResult analyze(byte[] fileBytes, String filename, String mimeType, String declaredDocumentType, String knownHashesCsv) {
        if (!flags.isOcrEnabled() || baseUrl.isEmpty()) {
            return fallbackAnalysis(declaredDocumentType, "OCR service disabled or unconfigured");
        }
        return breaker.executeWithRetry(1, () -> callAnalyze(fileBytes, filename, mimeType, declaredDocumentType, knownHashesCsv),
                () -> fallbackAnalysis(declaredDocumentType, "OCR service unavailable"));
    }

    public ConsistencyResult checkConsistency(List<Map<String, Object>> documents, String expectedApplicantName) {
        if (!flags.isOcrEnabled() || baseUrl.isEmpty()) {
            return new ConsistencyResult(false, List.of("OCR_UNAVAILABLE"), List.of(),
                    "MANUAL_VERIFICATION_REQUIRED", true,
                    Map.of("en", "Automated OCR consistency check unavailable; queued for officer review."));
        }
        return breaker.executeWithRetry(1, () -> callConsistency(documents, expectedApplicantName),
                () -> new ConsistencyResult(false, List.of("OCR_CONSISTENCY_FAILED"), List.of(),
                        "MANUAL_VERIFICATION_REQUIRED", true,
                        Map.of("en", "OCR consistency check failed; queued for officer review.")));
    }

    @SuppressWarnings("unchecked")
    private OcrAnalysisResult callAnalyze(byte[] fileBytes, String filename, String mimeType, String declaredDocumentType, String knownHashesCsv) {
        if (!skipUrlCheckForTest) {
            OutboundUrlValidator.validateHttpsPublic(baseUrl, null);
        }
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        var fileHeaders = new HttpHeaders();
        fileHeaders.setContentType(MediaType.parseMediaType(mimeType));
        var resource = new ByteArrayResource(fileBytes) {
            @Override
            public String getFilename() {
                return filename;
            }
        };
        body.add("file", new HttpEntity<>(resource, fileHeaders));
        if (declaredDocumentType != null && !declaredDocumentType.isBlank()) {
            body.add("document_type", declaredDocumentType);
        }
        if (knownHashesCsv != null && !knownHashesCsv.isBlank()) {
            body.add("known_hashes", knownHashesCsv);
        }

        var spec = client.post()
                .uri(baseUrl + "/ocr/analyze")
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .header("X-Correlation-ID", correlation());
        if (!serviceToken.isEmpty()) {
            spec = spec.header("X-OCR-Service-Token", serviceToken);
        }
        Map<String, Object> resp = spec.body(body).retrieve().body(Map.class);
        if (resp == null || resp.get("outcome") == null) {
            throw new IllegalStateException("Malformed OCR response");
        }
        Map<String, Object> quality = (Map<String, Object>) resp.getOrDefault("quality", Map.of());
        Map<String, Object> auth = (Map<String, Object>) resp.getOrDefault("authenticity", Map.of());
        return new OcrAnalysisResult(
                Objects.toString(resp.get("document_type"), declaredDocumentType),
                Objects.toString(resp.get("predicted_document_type"), declaredDocumentType),
                toDouble(resp.get("classification_confidence")),
                Objects.toString(resp.get("language"), "en"),
                Objects.toString(resp.get("ocr_engine"), "unknown"),
                Boolean.TRUE.equals(resp.get("engine_available")),
                toDouble(quality.get("quality_score")),
                toStringList(quality.get("issues")),
                (Map<String, Object>) resp.getOrDefault("extracted_fields", Map.of()),
                toStringList(resp.get("missing_fields")),
                toStringList(resp.get("validation_errors")),
                Boolean.TRUE.equals(resp.get("is_expired")),
                Boolean.TRUE.equals(resp.get("is_duplicate_submission")),
                toStringList(auth.get("indicators")),
                Objects.toString(resp.get("outcome"), "MANUAL_VERIFICATION_REQUIRED"),
                Boolean.TRUE.equals(resp.get("requires_human_review")),
                (Map<String, String>) resp.getOrDefault("citizen_feedback", Map.of()),
                Objects.toString(resp.get("sha256_digest"), ""),
                Objects.toString(resp.get("perceptual_hash"), "")
        );
    }

    @SuppressWarnings("unchecked")
    private ConsistencyResult callConsistency(List<Map<String, Object>> documents, String expectedApplicantName) {
        if (!skipUrlCheckForTest) {
            OutboundUrlValidator.validateHttpsPublic(baseUrl, null);
        }
        var spec = client.post()
                .uri(baseUrl + "/ocr/consistency")
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Correlation-ID", correlation());
        if (!serviceToken.isEmpty()) {
            spec = spec.header("X-OCR-Service-Token", serviceToken);
        }
        Map<String, Object> payload = new java.util.LinkedHashMap<>();
        payload.put("documents", documents);
        if (expectedApplicantName != null && !expectedApplicantName.isBlank()) {
            payload.put("expected_applicant_name", expectedApplicantName);
        }
        Map<String, Object> resp = spec.body(payload).retrieve().body(Map.class);
        if (resp == null || resp.get("outcome") == null) {
            throw new IllegalStateException("Malformed OCR consistency response");
        }
        return new ConsistencyResult(
                Boolean.TRUE.equals(resp.get("consistent")),
                toStringList(resp.get("inconsistencies")),
                toStringList(resp.get("duplicate_pairs")),
                Objects.toString(resp.get("outcome"), "MANUAL_VERIFICATION_REQUIRED"),
                Boolean.TRUE.equals(resp.get("requires_human_review")),
                (Map<String, String>) resp.getOrDefault("citizen_feedback", Map.of())
        );
    }

    private static OcrAnalysisResult fallbackAnalysis(String declaredType, String reason) {
        String safeType = declaredType == null ? "UNKNOWN" : declaredType;
        return new OcrAnalysisResult(
                safeType, safeType, 0.0, "en", "none", false, 0.0,
                List.of("OCR_UNAVAILABLE"), Map.of(), List.of(), List.of(reason),
                false, false, List.of(), "MANUAL_VERIFICATION_REQUIRED", true,
                Map.of(
                        "en", "Automated OCR is currently unavailable. Your document has been queued for officer verification.",
                        "mr", "स्वयंचलित OCR सध्या उपलब्ध नाही. तुमचा दस्तऐवज अधिकारी पडताळणीसाठी पाठवला आहे.",
                        "hi", "स्वचालित OCR वर्तमान में उपलब्ध नहीं है। आपका दस्तावेज़ अधिकारी सत्यापन के लिए भेजा गया है."
                ), "", "");
    }

    private static double toDouble(Object v) {
        return v instanceof Number n ? n.doubleValue() : 0.0;
    }

    @SuppressWarnings("unchecked")
    private static List<String> toStringList(Object v) {
        if (v instanceof List<?> list) {
            return list.stream().map(Object::toString).toList();
        }
        return List.of();
    }

    private static String correlation() {
        String c = MDC.get("correlation");
        return (c == null || c.isBlank()) ? UUID.randomUUID().toString() : c;
    }
}
