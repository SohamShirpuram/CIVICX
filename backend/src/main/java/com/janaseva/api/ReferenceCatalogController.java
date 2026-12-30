package com.janaseva.api;

import com.janaseva.auth.security.DistributedRateLimiter;
import com.janaseva.auth.security.Gateway;
import com.janaseva.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public read-only municipal reference catalog for registered citizens and eligible guests.
 * Never exposes officer identities, private contact details, or administrative metadata.
 */
@RestController
@RequestMapping("/api/v1/reference")
@ConditionalOnProperty(name = "jana.features.business-api-enabled", havingValue = "true")
public class ReferenceCatalogController {
    public record MunicipalityRef(UUID id, String code, String name) {}
    public record WardRef(UUID id, UUID municipalityId, String code, String name) {}
    public record CategoryRef(UUID id, UUID municipalityId, UUID departmentId, String code,
                              String nameEn, String nameMr, String nameHi,
                              String defaultSeverity, boolean guestEligible, int slaHours) {}
    public record SubCategoryCatalog(UUID categoryId, String subCategoryCode, boolean guestEligible,
                                     String defaultSeverity, Map<String, String> labels) {}
    public record DepartmentCatalog(UUID departmentId, UUID municipalityId, String departmentCode,
                                    Map<String, String> labels, List<SubCategoryCatalog> subCategories) {}

    private final JdbcTemplate db;
    private final DistributedRateLimiter rateLimiter;
    private final java.util.Set<String> trustedProxies;

    public ReferenceCatalogController(
            JdbcTemplate db,
            DistributedRateLimiter rateLimiter,
            @Value("${jana.otp.trusted-proxies:}") List<String> trustedProxies) {
        this.db = db;
        this.rateLimiter = rateLimiter;
        this.trustedProxies = trustedProxies == null ? java.util.Set.of() : java.util.Set.copyOf(trustedProxies);
    }

    @GetMapping("/municipalities")
    public ResponseEntity<ApiResponse<List<MunicipalityRef>>> municipalities(HttpServletRequest req) {
        rateLimit(req);
        var list = db.query("""
            select id, code, name from foundation.municipalities order by name asc
            """, (rs, n) -> new MunicipalityRef(
                rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3)));
        return cachedOk(list);
    }

    @GetMapping("/wards")
    public ResponseEntity<ApiResponse<List<WardRef>>> wards(
            @RequestParam(required = false) UUID municipalityId, HttpServletRequest req) {
        rateLimit(req);
        String sql = municipalityId == null
                ? "select id, municipality_id, code, name from foundation.wards order by code asc"
                : "select id, municipality_id, code, name from foundation.wards where municipality_id = ? order by code asc";
        var list = municipalityId == null
                ? db.query(sql, (rs, n) -> new WardRef(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4)))
                : db.query(sql, (rs, n) -> new WardRef(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4)), municipalityId);
        return cachedOk(list);
    }

    @GetMapping("/categories")
    public ResponseEntity<ApiResponse<List<CategoryRef>>> categories(
            @RequestParam(required = false) UUID municipalityId,
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(defaultValue = "false") boolean guestOnly,
            HttpServletRequest req) {
        rateLimit(req);
        StringBuilder sql = new StringBuilder("""
            select id, municipality_id, default_department_id, code, name_en, name_mr, name_hi,
                   default_severity, guest_eligible, sla_hours
            from foundation.complaint_categories
            where active = true
            """);
        List<Object> params = new ArrayList<>();
        if (municipalityId != null) {
            sql.append(" and municipality_id = ?");
            params.add(municipalityId);
        }
        if (departmentId != null) {
            sql.append(" and default_department_id = ?");
            params.add(departmentId);
        }
        if (guestOnly) {
            sql.append(" and guest_eligible = true and default_severity = 'MINOR'");
        }
        sql.append(" order by code asc");
        var list = db.query(sql.toString(), (rs, n) -> new CategoryRef(
                rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getObject(3, UUID.class),
                rs.getString(4), rs.getString(5), rs.getString(6), rs.getString(7),
                rs.getString(8), rs.getBoolean(9), rs.getInt(10)), params.toArray());
        return cachedOk(list);
    }

    @GetMapping("/departments")
    public ResponseEntity<ApiResponse<List<DepartmentCatalog>>> departments(
            @RequestParam(required = false) UUID municipalityId,
            @RequestParam(defaultValue = "false") boolean guestOnly,
            HttpServletRequest req) {
        rateLimit(req);
        String deptSql = municipalityId == null
                ? "select id, municipality_id, code, name from foundation.departments order by name asc"
                : "select id, municipality_id, code, name from foundation.departments where municipality_id = ? order by name asc";
        var depts = municipalityId == null
                ? db.query(deptSql, (rs, n) -> new Object[] { rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4) })
                : db.query(deptSql, (rs, n) -> new Object[] { rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4) }, municipalityId);

        StringBuilder catSql = new StringBuilder("""
            select id, default_department_id, code, name_en, name_mr, name_hi, default_severity, guest_eligible
            from foundation.complaint_categories
            where active = true
            """);
        List<Object> catParams = new ArrayList<>();
        if (municipalityId != null) {
            catSql.append(" and municipality_id = ?");
            catParams.add(municipalityId);
        }
        if (guestOnly) {
            catSql.append(" and guest_eligible = true and default_severity = 'MINOR'");
        }
        catSql.append(" order by code asc");

        Map<UUID, List<SubCategoryCatalog>> byDept = new LinkedHashMap<>();
        db.query(catSql.toString(), rs -> {
            UUID deptId = rs.getObject(2, UUID.class);
            byDept.computeIfAbsent(deptId, k -> new ArrayList<>()).add(new SubCategoryCatalog(
                    rs.getObject(1, UUID.class),
                    rs.getString(3),
                    rs.getBoolean(8),
                    rs.getString(7),
                    Map.of("en", rs.getString(4), "mr", rs.getString(5), "hi", rs.getString(6))));
        }, catParams.toArray());

        List<DepartmentCatalog> out = new ArrayList<>();
        for (var d : depts) {
            UUID deptId = (UUID) d[0];
            UUID muniId = (UUID) d[1];
            String code = (String) d[2];
            String name = (String) d[3];
            List<SubCategoryCatalog> subs = byDept.getOrDefault(deptId, List.of());
            if (guestOnly && subs.isEmpty()) continue;
            out.add(new DepartmentCatalog(
                    deptId,
                    muniId,
                    code,
                    Map.of("en", name, "mr", name, "hi", name),
                    subs));
        }
        return cachedOk(out);
    }

    private void rateLimit(HttpServletRequest req) {
        String ip = Gateway.resolveClientIp(req, trustedProxies);
        rateLimiter.check(DistributedRateLimiter.Category.SEARCH, "ref:" + ip, 120, 60);
    }

    private static <T> ResponseEntity<ApiResponse<T>> cachedOk(T body) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=300")
                .body(ApiResponse.ok(body));
    }
}
