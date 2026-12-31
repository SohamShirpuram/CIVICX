package com.janaseva.api;

import com.janaseva.ai.GuruAiTaskDispatcher;
import com.janaseva.ai.GuruGradioClient;
import com.janaseva.auth.security.DistributedRateLimiter;
import com.janaseva.auth.security.Gateway;
import com.janaseva.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ai")
public class GuruAiController {
    public record ClassifyReq(@NotBlank @Size(max = 4000) String complaint) {}
    public record DispatchReq(@NotNull GuruAiTaskDispatcher.AiTask task, @NotBlank @Size(max = 4000) String complaint) {}

    private static final Set<String> VALID_SEVERITIES = Set.of("MINOR", "MODERATE", "MAJOR", "CRITICAL");

    private final GuruAiTaskDispatcher dispatcher;
    private final DistributedRateLimiter rateLimiter;
    private final JdbcTemplate db;
    private final Set<String> trustedProxies;

    public GuruAiController(
            GuruAiTaskDispatcher dispatcher,
            DistributedRateLimiter rateLimiter,
            JdbcTemplate db,
            @Value("${jana.otp.trusted-proxies:}") List<String> trustedProxies) {
        this.dispatcher = dispatcher;
        this.rateLimiter = rateLimiter;
        this.db = db;
        this.trustedProxies = trustedProxies == null ? Set.of() : Set.copyOf(trustedProxies);
    }

    @GetMapping("/capabilities")
    public ApiResponse<GuruAiTaskDispatcher.CapabilitiesResponse> capabilities() {
        return ApiResponse.ok(dispatcher.capabilities());
    }

    @PostMapping("/classify")
    public ApiResponse<GuruGradioClient.ClassificationResponse> classify(
            @Valid @RequestBody ClassifyReq req, HttpServletRequest httpReq) {
        String ip = Gateway.resolveClientIp(httpReq, trustedProxies);
        rateLimiter.check(DistributedRateLimiter.Category.SEARCH, "ai:classify:" + ip, 30, 60);
        GuruGradioClient.ClassificationResponse raw = dispatcher
                .dispatch(GuruAiTaskDispatcher.AiTask.CLASSIFY_COMPLAINT, req.complaint())
                .prediction();
        Map<String, Object> mapped = mapToMasterData(raw.classification());
        return ApiResponse.ok(new GuruGradioClient.ClassificationResponse(
                raw.provider(), raw.spaceUrl(), raw.eventId(), raw.latencyMs(), raw.classification(), mapped));
    }

    @PostMapping("/dispatch")
    public ApiResponse<GuruGradioClient.ClassificationResponse> dispatch(
            @Valid @RequestBody DispatchReq req, HttpServletRequest httpReq) {
        String ip = Gateway.resolveClientIp(httpReq, trustedProxies);
        rateLimiter.check(DistributedRateLimiter.Category.SEARCH, "ai:dispatch:" + ip, 30, 60);
        GuruGradioClient.ClassificationResponse raw = dispatcher
                .dispatch(req.task(), req.complaint())
                .prediction();
        Map<String, Object> mapped = mapToMasterData(raw.classification());
        return ApiResponse.ok(new GuruGradioClient.ClassificationResponse(
                raw.provider(), raw.spaceUrl(), raw.eventId(), raw.latencyMs(), raw.classification(), mapped));
    }

    private Map<String, Object> mapToMasterData(Object classification) {
        if (!(classification instanceof Map<?, ?> map)) {
            return Map.of();
        }
        Map<String, Object> out = new LinkedHashMap<>();
        String deptLabel = firstString(map, "department", "department_name", "departmentCode", "department_code");
        if (deptLabel != null) {
            var rows = db.queryForList("""
                select id, code, name from foundation.departments
                where active = true and (upper(code) = upper(?) or upper(name) = upper(?))
                limit 1
                """, deptLabel, deptLabel);
            if (!rows.isEmpty()) {
                out.put("departmentId", rows.getFirst().get("id"));
                out.put("departmentCode", rows.getFirst().get("code"));
                out.put("departmentName", rows.getFirst().get("name"));
            }
        }
        String catLabel = firstString(map, "category", "category_name", "sub_category", "subCategory");
        if (catLabel != null) {
            var rows = db.queryForList("""
                select id, code, name_en, default_department_id from foundation.complaint_categories
                where active = true and (upper(code) = upper(?) or upper(name_en) = upper(?) or upper(name_hi) = upper(?) or upper(name_mr) = upper(?))
                limit 1
                """, catLabel, catLabel, catLabel, catLabel);
            if (!rows.isEmpty()) {
                out.put("categoryId", rows.getFirst().get("id"));
                out.put("categoryCode", rows.getFirst().get("code"));
                out.put("categoryName", rows.getFirst().get("name_en"));
            }
        }
        String sev = firstString(map, "severity", "priority");
        if (sev != null) {
            String upper = sev.toUpperCase(Locale.ROOT);
            if (VALID_SEVERITIES.contains(upper)) {
                out.put("severity", upper);
            }
        }
        return out;
    }

    private static String firstString(Map<?, ?> map, String... keys) {
        for (String k : keys) {
            Object v = map.get(k);
            if (v instanceof String s && !s.isBlank()) {
                return s.strip();
            }
        }
        return null;
    }
}
