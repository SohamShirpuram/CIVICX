package com.janaseva.ai;

import com.janaseva.common.BusinessException;
import com.janaseva.common.FeatureFlags;
import com.janaseva.common.IdempotencyService;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Centralized AI Task Dispatcher routing supported tasks to the single
 * Hugging Face Gradio Space (/predict) with PII minimization, bounded
 * concurrency, and short-TTL response reuse.
 */
@Service
public class GuruAiTaskDispatcher {
    public enum AiTask {
        CHAT,
        CLASSIFY_COMPLAINT,
        DETECT_LANGUAGE,
        RECOMMEND_DEPARTMENT,
        CLASSIFY_SEVERITY,
        SUMMARIZE_COMPLAINT,
        PROCESS_AUDIO,
        EXTRACT_COMPLAINT_FIELDS,
        IDENTIFY_MISSING_INFORMATION,
        GENERATE_EMBEDDING
    }

    public record CapabilitiesResponse(
            boolean guruAiEnabled,
            String spaceUrl,
            String apiName,
            boolean chatbotEnabled,
            boolean voiceEnabled,
            boolean embeddingsEnabled,
            List<String> supportedTasks,
            List<String> unsupportedTasks) {}

    public record DispatchResult(
            AiTask task,
            boolean cached,
            GuruGradioClient.ClassificationResponse prediction) {}

    private record CacheEntry(GuruGradioClient.ClassificationResponse response, Instant expiresAt) {}

    private static final Set<AiTask> PREDICT_TASKS = Set.of(
            AiTask.CLASSIFY_COMPLAINT,
            AiTask.DETECT_LANGUAGE,
            AiTask.RECOMMEND_DEPARTMENT,
            AiTask.CLASSIFY_SEVERITY,
            AiTask.SUMMARIZE_COMPLAINT,
            AiTask.EXTRACT_COMPLAINT_FIELDS,
            AiTask.IDENTIFY_MISSING_INFORMATION
    );

    private static final Pattern EMAIL_RE = Pattern.compile("[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}");
    private static final Pattern PHONE_RE = Pattern.compile("(?:\\+?91[-\\s]?)?[6-9]\\d{9}\\b");
    private static final int MAX_CACHE_ENTRIES = 100;
    private static final long CACHE_TTL_SECONDS = 300;

    private final GuruGradioClient gradioClient;
    private final FeatureFlags flags;
    private final Clock clock;
    private final String spaceUrl;
    private final String apiName;
    private final Semaphore concurrencyGate = new Semaphore(2);
    private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();

    public GuruAiTaskDispatcher(
            GuruGradioClient gradioClient,
            FeatureFlags flags,
            Clock clock,
            @Value("${jana.ai.base-url:${GURU_AI_URL:${GURU_AI_BASE_URL:https://vidhit10-guru-jana-seva-api.hf.space}}}") String spaceUrl,
            @Value("${jana.ai.api-name:${GURU_AI_API_NAME:/predict}}") String apiName) {
        this.gradioClient = gradioClient;
        this.flags = flags;
        this.clock = clock;
        this.spaceUrl = spaceUrl == null ? "" : spaceUrl.strip();
        this.apiName = apiName == null ? "/predict" : apiName.strip();
    }

    public CapabilitiesResponse capabilities() {
        boolean localChat = flags.isGuruAiEnabled()
                && (spaceUrl.startsWith("http://127.0.0.1:") || spaceUrl.startsWith("http://localhost:"));
        return new CapabilitiesResponse(
                flags.isGuruAiEnabled(),
                spaceUrl,
                apiName,
                localChat,
                false,
                false,
                localChat
                        ? List.of(
                                "CLASSIFY_COMPLAINT",
                                "DETECT_LANGUAGE",
                                "RECOMMEND_DEPARTMENT",
                                "CLASSIFY_SEVERITY",
                                "SUMMARIZE_COMPLAINT",
                                "EXTRACT_COMPLAINT_FIELDS",
                                "IDENTIFY_MISSING_INFORMATION",
                                "CHAT")
                        : List.of(
                                "CLASSIFY_COMPLAINT",
                                "DETECT_LANGUAGE",
                                "RECOMMEND_DEPARTMENT",
                                "CLASSIFY_SEVERITY",
                                "SUMMARIZE_COMPLAINT",
                                "EXTRACT_COMPLAINT_FIELDS",
                                "IDENTIFY_MISSING_INFORMATION"),
                localChat
                        ? List.of("PROCESS_AUDIO", "GENERATE_EMBEDDING")
                        : List.of("CHAT", "PROCESS_AUDIO", "GENERATE_EMBEDDING")
        );
    }

    public DispatchResult dispatch(AiTask task, String rawComplaint) {
        if (task == null) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "AI_TASK_REQUIRED", "AI task is required");
        }
        if (!PREDICT_TASKS.contains(task)) {
            throw new BusinessException(HttpStatus.NOT_IMPLEMENTED, "GURU_TASK_UNSUPPORTED",
                    "Task " + task.name() + " is not supported by the current GURU Space API (/predict only).");
        }
        if (!flags.isGuruAiEnabled()) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "GURU_AI_DISABLED",
                    "GURU AI classification is currently disabled. Please continue submitting your complaint manually.");
        }

        String minimized = minimizeInput(rawComplaint);
        String key = IdempotencyService.sha256(minimized);
        Instant now = clock.instant();
        CacheEntry hit = cache.get(key);
        if (hit != null && hit.expiresAt().isAfter(now)) {
            return new DispatchResult(task, true, hit.response());
        }

        boolean acquired = false;
        try {
            acquired = concurrencyGate.tryAcquire(2, TimeUnit.SECONDS);
            if (!acquired) {
                throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "GURU_AI_BUSY",
                        "GURU AI is handling maximum concurrent requests. Please retry or submit manually.");
            }
            GuruGradioClient.ClassificationResponse fresh = gradioClient.classifyComplaint(minimized);
            if (cache.size() >= MAX_CACHE_ENTRIES) {
                cache.clear();
            }
            cache.put(key, new CacheEntry(fresh, now.plusSeconds(CACHE_TTL_SECONDS)));
            return new DispatchResult(task, false, fresh);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "GURU_AI_INTERRUPTED",
                    "GURU AI request interrupted. Please submit manually.");
        } finally {
            if (acquired) {
                concurrencyGate.release();
            }
        }
    }

    static String minimizeInput(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "COMPLAINT_REQUIRED", "Complaint text cannot be empty");
        }
        String stripped = raw.strip();
        String lower = stripped.toLowerCase(Locale.ROOT);
        if (lower.contains("bearer ") || lower.contains("password=") || lower.contains("refresh_token")
                || lower.contains("-----begin")) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "SENSITIVE_DATA_PROHIBITED",
                    "Credentials and tokens must never be sent to external AI.");
        }
        String noEmail = EMAIL_RE.matcher(stripped).replaceAll("[EMAIL]");
        return PHONE_RE.matcher(noEmail).replaceAll("[PHONE]");
    }
}
