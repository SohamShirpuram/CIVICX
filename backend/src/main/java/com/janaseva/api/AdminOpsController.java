package com.janaseva.api;

import com.janaseva.auth.security.SecurityMonitorService;
import com.janaseva.common.ApiResponse;
import java.util.List;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin")
@ConditionalOnProperty(name = "jana.features.business-api-enabled", havingValue = "true")
public class AdminOpsController {
    private final SecurityMonitorService monitor;
    private final JdbcTemplate db;

    public AdminOpsController(SecurityMonitorService monitor, JdbcTemplate db) {
        this.monitor = monitor;
        this.db = db;
    }

    @GetMapping("/security/audit-chain/verify")
    @PreAuthorize("@access.directory()")
    public ApiResponse<Map<String, Boolean>> verifyAuditChain() {
        return ApiResponse.ok(Map.of("valid", monitor.verifyChainIntegrity()));
    }

    @GetMapping("/security/detections")
    @PreAuthorize("@access.directory()")
    public ApiResponse<List<Map<String, Object>>> listDetections(
            @RequestParam(defaultValue = "25") int limit) {
        int capped = Math.max(1, Math.min(limit, 100));
        return ApiResponse.ok(db.queryForList("""
            select id, event_type, severity, actor_id, source_key, detail, correlation_id, occurred_at
            from foundation.security_detections
            order by occurred_at desc
            limit ?
            """, capped));
    }
}
