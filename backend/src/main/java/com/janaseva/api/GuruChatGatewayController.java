package com.janaseva.api;

import com.janaseva.auth.security.DistributedRateLimiter;
import com.janaseva.auth.security.Gateway;
import com.janaseva.common.ApiResponse;
import com.janaseva.common.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestClient;

@RestController
@RequestMapping("/api/v1/guru")
public class GuruChatGatewayController {
    public record ChatTurnReq(@NotBlank String role, @NotBlank @Size(max = 4000) String text) {}

    public record GuruChatReq(
            String sessionId,
            @NotBlank @Size(max = 4000) String message,
            String language,
            String state,
            String intent,
            List<ChatTurnReq> history,
            Map<String, Object> collected) {}

    private final RestClient fastApiClient;
    private final JdbcTemplate db;
    private final DistributedRateLimiter rateLimiter;
    private final Set<String> trustedProxies;

    public GuruChatGatewayController(
            JdbcTemplate db,
            DistributedRateLimiter rateLimiter,
            @Value("${jana.guru.chat-url:${GURU_CHAT_URL:${OCR_SERVICE_URL:http://127.0.0.1:8090}}}") String fastApiUrl,
            @Value("${jana.otp.trusted-proxies:}") List<String> trustedProxies) {
        this.db = db;
        this.rateLimiter = rateLimiter;
        this.trustedProxies = trustedProxies == null ? Set.of() : Set.copyOf(trustedProxies);
        var rf = new SimpleClientHttpRequestFactory();
        rf.setConnectTimeout(Duration.ofSeconds(3));
        rf.setReadTimeout(Duration.ofSeconds(32));
        String base = (fastApiUrl == null || fastApiUrl.isBlank())
                ? "http://127.0.0.1:8090"
                : fastApiUrl.strip().replaceAll("/+$", "");
        this.fastApiClient = RestClient.builder().baseUrl(base).requestFactory(rf).build();
    }

    @GetMapping("/status")
    public ApiResponse<Map<String, Object>> status() {
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> health = fastApiClient.get()
                    .uri("/health")
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(Map.class);
            if (health != null && Boolean.TRUE.equals(health.get("ready"))) {
                Map<String, Object> out = new LinkedHashMap<>(health);
                out.put("reachable", true);
                out.put("providerConfigured", true);
                out.put("provider", "LOCAL_GURU_QLORA");
                out.put("model", "Qwen/Qwen2.5-0.5B-Instruct");
                return ApiResponse.ok(out);
            }
        } catch (Exception ignored) {
            // Fallback to /guru/health if ocr-service is used
        }
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> health = fastApiClient.get()
                    .uri("/guru/health")
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(Map.class);
            if (health != null) {
                Map<String, Object> out = new LinkedHashMap<>(health);
                out.put("reachable", true);
                return ApiResponse.ok(out);
            }
        } catch (Exception ignored) {
            // Conversational engine is offline or unreachable.
        }
        Map<String, Object> fallback = new LinkedHashMap<>();
        fallback.put("reachable", false);
        fallback.put("providerConfigured", false);
        fallback.put("provider", null);
        fallback.put("model", null);
        return ApiResponse.ok(fallback);
    }

    @PostMapping("/chat")
    public ApiResponse<Map<String, Object>> chat(@Valid @RequestBody GuruChatReq req, HttpServletRequest httpReq) {
        String ip = Gateway.resolveClientIp(httpReq, trustedProxies);
        rateLimiter.check(DistributedRateLimiter.Category.SEARCH, "guru:chat:" + ip, 30, 60);

        List<Map<String, Object>> categories = safeQueryList("""
                select code, name_en as name from foundation.complaint_categories
                where active = true order by name_en asc limit 30
                """);
        List<Map<String, Object>> wards = safeQueryList("""
                select code, name from foundation.wards
                where active = true order by name asc limit 30
                """);
        List<Map<String, Object>> serviceTypes = safeQueryList("""
                select code, name_en as "nameEn", required_document_types::text as "requiredDocumentTypes"
                from foundation.application_service_types
                where active = true order by name_en asc limit 15
                """);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("session_id", req.sessionId());
        payload.put("message", req.message());
        payload.put("language", req.language() == null || req.language().isBlank() ? "English" : req.language());
        payload.put("state", req.state() == null || req.state().isBlank() ? "GREETING" : req.state());
        payload.put("intent", req.intent());
        payload.put("history", req.history() == null ? List.of() : req.history());
        payload.put("collected", req.collected() == null ? Map.of() : req.collected());
        payload.put("categories", categories);
        payload.put("wards", wards);
        payload.put("service_types", serviceTypes);

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> response = fastApiClient.post()
                    .uri("/chat")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);
            return ApiResponse.ok(response == null ? Map.of() : response);
        } catch (HttpClientErrorException.NotFound nf) {
            // Fallback to /guru/chat if ocr-service is configured
        } catch (HttpClientErrorException | HttpServerErrorException ex) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "GURU_CHAT_UNAVAILABLE",
                    "GURU conversational AI is not configured or temporarily unavailable. Please use the complaint form or track your request manually.");
        } catch (Exception ex) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "GURU_CHAT_UNREACHABLE",
                    "GURU conversational service is currently offline. Please submit your complaint using the form.");
        }

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> response = fastApiClient.post()
                    .uri("/guru/chat")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);
            return ApiResponse.ok(response == null ? Map.of() : response);
        } catch (HttpClientErrorException | HttpServerErrorException ex) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "GURU_CHAT_UNAVAILABLE",
                    "GURU conversational AI is not configured or temporarily unavailable. Please use the complaint form or track your request manually.");
        } catch (Exception ex) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "GURU_CHAT_UNREACHABLE",
                    "GURU conversational service is currently offline. Please submit your complaint using the form.");
        }
    }

    private List<Map<String, Object>> safeQueryList(String sql) {
        try {
            return db.queryForList(sql);
        } catch (Exception ex) {
            return List.of();
        }
    }
}
