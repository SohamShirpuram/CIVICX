package com.janaseva.api;

import com.janaseva.audit.BusinessAuditService;
import com.janaseva.auth.rbac.Access;
import com.janaseva.auth.security.DistributedRateLimiter;
import com.janaseva.auth.security.Gateway;
import com.janaseva.common.ApiResponse;
import com.janaseva.common.BusinessException;
import com.janaseva.common.IdempotencyService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class PortalContentController {
    public record ContactReq(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Email @Size(max = 160) String email,
            @NotBlank @Size(max = 160) String subject,
            @NotBlank @Size(max = 2000) String message) {}

    public record NoticeCreateReq(
            @NotBlank @Size(max = 200) String titleEn,
            @NotBlank @Size(max = 200) String titleMr,
            @NotBlank @Size(max = 200) String titleHi,
            @NotBlank @Size(max = 4000) String descriptionEn,
            @NotBlank @Size(max = 4000) String descriptionMr,
            @NotBlank @Size(max = 4000) String descriptionHi,
            @NotBlank @Size(max = 48) String category,
            @NotBlank String priority,
            @Size(max = 256) String sourceUrl,
            boolean isDemo) {}

    public record NoticeStatusReq(@NotBlank String status) {}

    public record TalukaRef(String code, String name, double lat, double lng) {}

    private static final List<TalukaRef> NANDED_TALUKAS = List.of(
            new TalukaRef("NANDED", "Nanded", 19.1383, 77.3210),
            new TalukaRef("ARDHAPUR", "Ardhapur", 19.2830, 77.3750),
            new TalukaRef("MUDKHED", "Mudkhed", 19.1667, 77.5167),
            new TalukaRef("BHOKAR", "Bhokar", 19.2167, 77.6667),
            new TalukaRef("UMRI", "Umri", 19.0400, 77.6900),
            new TalukaRef("DHARMABAD", "Dharmabad", 18.9000, 77.8500),
            new TalukaRef("BILOLI", "Biloli", 18.7700, 77.7300),
            new TalukaRef("NAIGAON", "Naigaon (Khairgaon)", 18.8800, 77.5400),
            new TalukaRef("DEGLUR", "Deglur", 18.5500, 77.5700),
            new TalukaRef("MUKHED", "Mukhed", 18.7100, 77.3700),
            new TalukaRef("KANDHAR", "Kandhar", 18.8800, 77.2000),
            new TalukaRef("LOHA", "Loha", 18.9500, 77.1100),
            new TalukaRef("HADGAON", "Hadgaon", 19.4900, 77.6600),
            new TalukaRef("HIMAYATNAGAR", "Himayatnagar", 19.4300, 77.8700),
            new TalukaRef("KINWAT", "Kinwat", 19.6200, 78.2000),
            new TalukaRef("MAHUR", "Mahur", 19.8300, 77.9100)
    );

    private final JdbcTemplate db;
    private final Access access;
    private final DistributedRateLimiter rateLimiter;
    private final BusinessAuditService audit;
    private final Set<String> trustedProxies;

    public PortalContentController(
            JdbcTemplate db,
            Access access,
            DistributedRateLimiter rateLimiter,
            BusinessAuditService audit,
            @Value("${jana.otp.trusted-proxies:}") List<String> trustedProxies) {
        this.db = db;
        this.access = access;
        this.rateLimiter = rateLimiter;
        this.audit = audit;
        this.trustedProxies = trustedProxies == null ? Set.of() : Set.copyOf(trustedProxies);
    }

    @GetMapping("/portal/notices")
    public ApiResponse<List<Map<String, Object>>> publicNotices() {
        var rows = db.queryForList("""
            select id, title_en, title_mr, title_hi, description_en, description_mr, description_hi,
                   category, priority, published_at, expires_at, source_url, is_demo
            from foundation.public_notices
            where status = 'PUBLISHED' and (expires_at is null or expires_at > now())
            order by published_at desc
            limit 30
            """);
        return ApiResponse.ok(rows);
    }

    @GetMapping("/portal/notices/{id}")
    public ApiResponse<Map<String, Object>> publicNotice(@PathVariable UUID id) {
        var rows = db.queryForList("""
            select id, title_en, title_mr, title_hi, description_en, description_mr, description_hi,
                   category, priority, published_at, expires_at, source_url, is_demo
            from foundation.public_notices
            where id = ? and status = 'PUBLISHED' and (expires_at is null or expires_at > now())
            """, id);
        if (rows.isEmpty()) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "NOTICE_NOT_FOUND", "Notice not found");
        }
        return ApiResponse.ok(rows.getFirst());
    }

    @PostMapping("/admin/portal/notices")
    @PreAuthorize("@access.directory()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createNotice(@Valid @RequestBody NoticeCreateReq req) {
        UUID actorId = access.currentUserId();
        UUID muniId = db.queryForObject("select id from foundation.municipalities where code = 'NWMC' limit 1", UUID.class);
        UUID id = UUID.randomUUID();
        db.update("""
            insert into foundation.public_notices(
                id, municipality_id, title_en, title_mr, title_hi,
                description_en, description_mr, description_hi,
                category, priority, source_url, status, is_demo, created_by, updated_by)
            values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED', ?, ?, ?)
            """, id, muniId, req.titleEn().strip(), req.titleMr().strip(), req.titleHi().strip(),
                req.descriptionEn().strip(), req.descriptionMr().strip(), req.descriptionHi().strip(),
                req.category().strip(), req.priority().strip(), req.sourceUrl(), req.isDemo(), actorId, actorId);
        audit.record(actorId, "HUMAN", "PORTAL_NOTICE_CREATED", "NOTICE", id, req.category());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(Map.of("id", id, "status", "PUBLISHED")));
    }

    @PatchMapping("/admin/portal/notices/{id}")
    @PreAuthorize("@access.directory()")
    public ApiResponse<Map<String, Object>> updateNoticeStatus(@PathVariable UUID id, @Valid @RequestBody NoticeStatusReq req) {
        UUID actorId = access.currentUserId();
        int updated = db.update("""
            update foundation.public_notices set status = ?, updated_by = ?, updated_at = now()
            where id = ?
            """, req.status().strip(), actorId, id);
        if (updated == 0) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "NOTICE_NOT_FOUND", "Notice not found");
        }
        audit.record(actorId, "HUMAN", "PORTAL_NOTICE_STATUS", "NOTICE", id, req.status().strip());
        return ApiResponse.ok(Map.of("id", id, "status", req.status().strip()));
    }

    @GetMapping("/portal/officials")
    public ApiResponse<List<Map<String, Object>>> officials() {
        var rows = db.queryForList("""
            select id, role_key, designation_en, designation_mr, designation_hi,
                   full_name, jurisdiction, source_url, verified_at, available, display_order
            from foundation.portal_officials
            order by display_order asc
            """);
        return ApiResponse.ok(rows);
    }

    @PostMapping("/portal/contact")
    public ResponseEntity<ApiResponse<Map<String, Object>>> submitContact(
            @Valid @RequestBody ContactReq req, HttpServletRequest httpReq) {
        String ip = Gateway.resolveClientIp(httpReq, trustedProxies);
        rateLimiter.check(DistributedRateLimiter.Category.SEARCH, "contact:" + ip, 5, 300);
        UUID id = UUID.randomUUID();
        db.update("""
            insert into foundation.contact_submissions(id, name, email, subject, message, remote_ip_hash)
            values (?, ?, ?, ?, ?, ?)
            """, id, req.name().strip(), req.email().strip().toLowerCase(),
                req.subject().strip(), req.message().strip(), IdempotencyService.sha256(ip));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(Map.of("id", id, "status", "RECEIVED")));
    }

    @GetMapping("/portal/stats")
    public ApiResponse<Map<String, Object>> publicStats() {
        Long totalGrievances = db.queryForObject(
                "select count(*) from foundation.grievances where soft_deleted = false", Long.class);
        Long resolvedGrievances = db.queryForObject(
                "select count(*) from foundation.grievances where soft_deleted = false and status = 'RESOLVED'", Long.class);
        Long activeDepartments = db.queryForObject(
                "select count(*) from foundation.departments", Long.class);
        Long activeWards = db.queryForObject(
                "select count(*) from foundation.wards", Long.class);
        return ApiResponse.ok(Map.of(
                "totalGrievances", totalGrievances == null ? 0L : totalGrievances,
                "resolvedGrievances", resolvedGrievances == null ? 0L : resolvedGrievances,
                "activeDepartments", activeDepartments == null ? 0L : activeDepartments,
                "activeWards", activeWards == null ? 0L : activeWards
        ));
    }

    @GetMapping("/portal/gis/talukas")
    public ApiResponse<Map<String, Object>> districtTalukas() {
        return ApiResponse.ok(Map.of(
                "district", "Nanded",
                "state", "Maharashtra",
                "boundaryPolygonStatus", "OFFICIAL_MRSAC_POLYGONS_PENDING",
                "talukas", NANDED_TALUKAS
        ));
    }

    @GetMapping("/portal/gis/summary")
    public ApiResponse<Map<String, Object>> gisSummary() {
        // Public aggregated counts only; never exposes citizen PII or private residential coordinates
        var byWard = db.queryForList("""
            select w.code as ward_code, w.name as ward_name, count(g.id) as grievance_count
            from foundation.wards w
            left join foundation.grievances g on g.ward_id = w.id and g.soft_deleted = false
            group by w.code, w.name
            order by w.code asc
            """);
        var byDepartment = db.queryForList("""
            select d.code as department_code, d.name as department_name, count(g.id) as grievance_count
            from foundation.departments d
            left join foundation.grievances g on g.department_id = d.id and g.soft_deleted = false
            group by d.code, d.name
            order by grievance_count desc
            """);
        return ApiResponse.ok(Map.of("byWard", byWard, "byDepartment", byDepartment));
    }
}
