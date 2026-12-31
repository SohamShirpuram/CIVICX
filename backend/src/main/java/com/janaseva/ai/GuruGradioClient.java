package com.janaseva.ai;

import com.janaseva.auth.security.OutboundUrlValidator;
import com.janaseva.common.BusinessException;
import com.janaseva.common.ResilienceExecutor;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

/**
 * Integrates the deployed Hugging Face Gradio Space (Vidhit10/guru-jana-seva-api)
 * using the Gradio REST queue + SSE protocol (/gradio_api/call/predict).
 */
@Service
public class GuruGradioClient {
    private static final Logger log = LoggerFactory.getLogger(GuruGradioClient.class);

    public record ClassificationResponse(
            String provider,
            String spaceUrl,
            String eventId,
            long latencyMs,
            Object classification,
            Map<String, Object> mappedRecommendation) {}

    private static final int MAX_SSE_BYTES = 131_072;

    private final String baseUrl;
    private final String apiPath;
    private final String hfToken;
    private final ResilienceExecutor breaker;
    private final ObjectMapper json;
    private RestClient client;
    private boolean skipUrlCheckForTest = false;

    public GuruGradioClient(
            Clock clock,
            ObjectMapper json,
            String baseUrl,
            String hfToken,
            int timeoutMs) {
        this(clock, json, baseUrl, "/predict", hfToken, timeoutMs);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public GuruGradioClient(
            Clock clock,
            ObjectMapper json,
            @Value("${jana.ai.base-url:${GURU_AI_URL:${GURU_AI_BASE_URL:https://vidhit10-guru-jana-seva-api.hf.space}}}") String baseUrl,
            @Value("${jana.ai.api-name:${GURU_AI_API_NAME:/predict}}") String apiName,
            @Value("${jana.ai.hf-token:${HF_TOKEN:}}") String hfToken,
            @Value("${jana.ai.timeout-ms:${GURU_AI_TIMEOUT:45000}}") int timeoutMs) {
        this.baseUrl = (baseUrl == null || baseUrl.isBlank())
                ? "https://vidhit10-guru-jana-seva-api.hf.space"
                : baseUrl.strip().replaceAll("/+$", "");
        String cleanFn = (apiName == null || apiName.isBlank()) ? "predict" : apiName.strip().replaceAll("^/+", "");
        if (!cleanFn.matches("[a-zA-Z0-9_-]{1,64}")) {
            throw new IllegalArgumentException("Invalid Gradio API function name");
        }
        this.apiPath = "/gradio_api/call/" + cleanFn;
        this.hfToken = hfToken == null ? "" : hfToken.strip();
        this.breaker = new ResilienceExecutor(3, 30_000, clock);
        this.json = json;
        int safeTimeout = Math.max(3000, Math.min(timeoutMs, 120_000));
        var rf = new SimpleClientHttpRequestFactory();
        rf.setConnectTimeout(Duration.ofMillis(Math.min(safeTimeout, 10_000)));
        rf.setReadTimeout(Duration.ofMillis(safeTimeout));
        this.client = RestClient.builder().requestFactory(rf).build();
    }

    public void setClientForTest(RestClient client) {
        this.client = client;
        this.skipUrlCheckForTest = true;
    }

    public ClassificationResponse classifyComplaint(String complaint) {
        if (complaint == null || complaint.isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "COMPLAINT_REQUIRED", "Complaint text cannot be empty");
        }
        String trimmed = complaint.strip();
        if (trimmed.length() > 4000) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "COMPLAINT_TOO_LONG", "Complaint exceeds 4000 characters");
        }
        if (!skipUrlCheckForTest && !isLocalUrl(baseUrl)) {
            OutboundUrlValidator.validateHttpsPublic(baseUrl, null);
        }
        String corr = correlation();
        var clientBusinessError = new java.util.concurrent.atomic.AtomicReference<BusinessException>();
        try {
            ClassificationResponse result = breaker.executeWithRetry(1, () -> {
                try {
                    if (isLocalUrl(baseUrl)) {
                        return invokeLocalAnalyze(trimmed, corr);
                    }
                    return invokePredict(trimmed, corr);
                } catch (BusinessException bex) {
                    clientBusinessError.set(bex);
                    return null;
                }
            }, () -> {
                throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "GURU_AI_UNAVAILABLE",
                        "GURU AI classification service is temporarily unavailable. Please continue submitting your complaint manually.");
            });
            if (clientBusinessError.get() != null) {
                throw clientBusinessError.get();
            }
            return result;
        } catch (BusinessException ex) {
            throw ex;
        } catch (RuntimeException ex) {
            log.warn("GURU_AI_GRADIO_ERROR correlation={} type={}", corr, ex.getClass().getSimpleName());
            throw new BusinessException(HttpStatus.BAD_GATEWAY, "GURU_AI_FAILED",
                    "GURU AI could not process the complaint right now. Please retry.");
        }
    }

    private static boolean isLocalUrl(String url) {
        return url != null && (url.startsWith("http://127.0.0.1:") || url.startsWith("http://localhost:"));
    }

    @SuppressWarnings("unchecked")
    private ClassificationResponse invokeLocalAnalyze(String complaint, String corr) {
        long startNs = System.nanoTime();
        Map<String, Object> resp = client.post()
                .uri(baseUrl + "/analyze")
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Correlation-ID", corr)
                .body(Map.of("complaint", complaint, "task", "CLASSIFY_COMPLAINT"))
                .retrieve()
                .body(Map.class);
        long latencyMs = Math.max(0L, (System.nanoTime() - startNs) / 1_000_000L);
        Object parsedResult = resp != null ? resp.get("result") : Map.of();
        log.info("GURU_AI_LOCAL_COMPLETE correlation={} latencyMs={}", corr, latencyMs);
        return new ClassificationResponse("local-guru-qlora", baseUrl, corr, latencyMs, parsedResult, Map.of());
    }

    @SuppressWarnings("unchecked")
    private ClassificationResponse invokePredict(String complaint, String corr) {
        long startNs = System.nanoTime();
        var postSpec = client.post()
                .uri(baseUrl + apiPath)
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Correlation-ID", corr);
        if (!hfToken.isEmpty()) {
            postSpec = postSpec.header("X-HF-Authorization", "Bearer " + hfToken);
        }
        Map<String, Object> submitResp = postSpec
                .body(Map.of("data", List.of(complaint)))
                .retrieve()
                .body(Map.class);
        if (submitResp == null || submitResp.get("event_id") == null) {
            throw new IllegalStateException("Missing event_id from Gradio queue");
        }
        String eventId = submitResp.get("event_id").toString();

        var getSpec = client.get()
                .uri(baseUrl + apiPath + "/" + eventId)
                .accept(MediaType.TEXT_EVENT_STREAM, MediaType.APPLICATION_JSON)
                .header("X-Correlation-ID", corr);
        if (!hfToken.isEmpty()) {
            getSpec = getSpec.header("X-HF-Authorization", "Bearer " + hfToken);
        }

        Object parsedResult = getSpec.exchange((req, res) -> {
            if (!res.getStatusCode().is2xxSuccessful()) {
                throw new IllegalStateException("Gradio SSE returned status " + res.getStatusCode().value());
            }
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(res.getBody(), StandardCharsets.UTF_8))) {
                return parseSseStream(reader);
            }
        });
        long latencyMs = Math.max(0L, (System.nanoTime() - startNs) / 1_000_000L);
        log.info("GURU_AI_GRADIO_COMPLETE correlation={} eventId={} latencyMs={}", corr, eventId, latencyMs);
        return new ClassificationResponse("huggingface-gradio", baseUrl, eventId, latencyMs, parsedResult, Map.of());
    }

    Object parseSseStream(BufferedReader reader) throws IOException {
        String currentEvent = null;
        String line;
        int totalBytes = 0;
        while ((line = reader.readLine()) != null) {
            totalBytes += line.length() + 1;
            if (totalBytes > MAX_SSE_BYTES) {
                throw new BusinessException(HttpStatus.BAD_GATEWAY, "GURU_AI_RESPONSE_TOO_LARGE",
                        "GURU AI response exceeded maximum allowed size.");
            }
            if (line.startsWith("event:")) {
                currentEvent = line.substring(6).trim();
            } else if (line.startsWith("data:")) {
                String dataStr = line.substring(5).trim();
                if ("error".equals(currentEvent)) {
                    String lower = dataStr.toLowerCase(java.util.Locale.ROOT);
                    if (lower.contains("zerogpu quota") || lower.contains("quota exceeded")) {
                        log.warn("GURU_AI_QUOTA_EXCEEDED");
                        throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "GURU_AI_QUOTA_EXCEEDED",
                                "GURU AI GPU quota is temporarily exhausted. You can continue submitting your complaint manually.");
                    }
                    throw new IllegalStateException("Gradio prediction error");
                }
                if ("complete".equals(currentEvent)) {
                    Object decoded = json.readValue(dataStr, Object.class);
                    if (decoded instanceof List<?> list && !list.isEmpty()) {
                        return list.getFirst();
                    }
                    return decoded;
                }
            }
        }
        throw new IllegalStateException("Gradio SSE stream ended without complete event");
    }

    private static String correlation() {
        String c = MDC.get("correlation");
        return (c == null || c.isBlank()) ? UUID.randomUUID().toString() : c;
    }
}
