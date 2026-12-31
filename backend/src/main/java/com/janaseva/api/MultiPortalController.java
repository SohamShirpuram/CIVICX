package com.janaseva.api;

import com.janaseva.audit.BusinessAuditService;
import com.janaseva.auth.rbac.Access;
import com.janaseva.common.ApiResponse;
import com.janaseva.common.BusinessException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Unified Multi-Department Portal APIs for Department Officers, Central Admin, and Collector.
 * All department scoping is resolved server-side from the authenticated user's assignments/roles.
 */
@RestController
@RequestMapping("/api/v1")
public class MultiPortalController {
    public record CreateDeptReq(
            @NotBlank @Size(max = 32) String code,
            @NotBlank @Size(max = 128) String name,
            @Size(max = 256) String description) {}
    public record DeptStatusReq(boolean active) {}

    private static final Set<String> ADMIN_ROLES = Set.of("MUNICIPAL_ADMIN", "SECURITY_ADMIN", "SUPER_ADMIN");
    private static final Set<String> COLLECTOR_ROLES = Set.of("COLLECTOR", "MUNICIPAL_ADMIN", "SUPER_ADMIN");

    private final JdbcTemplate db;
    private final Access access;
    private final BusinessAuditService audit;

    public MultiPortalController(JdbcTemplate db, Access access, BusinessAuditService audit) {
        this.db = db;
        this.access = access;
        this.audit = audit;
    }

    // ---------------- DEPARTMENT OFFICER PORTAL ----------------

    @GetMapping("/officer/dashboard")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<Map<String, Object>> officerDashboard() {
        UUID userId = access.currentUserId();
        var depts = db.queryForList("""
            select d.id, d.code, d.name, oa.municipality_id
            from foundation.officer_assignments oa
            join foundation.officer_profiles op on op.id = oa.officer_id
            join foundation.departments d on d.id = oa.department_id
            where op.user_id = ?
            limit 1
            """, userId);
        if (depts.isEmpty()) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "NO_DEPARTMENT_SCOPE",
                    "Officer account has no active department assignment");
        }
        var dept = depts.getFirst();
        UUID deptId = (UUID) dept.get("id");

        var stats = db.queryForMap("""
            select
                count(*) as total,
                count(*) filter (where g.status in ('SUBMITTED','PENDING_ROUTING','QUEUED','UNDER_REVIEW')) as pending,
                count(*) filter (where g.status = 'ASSIGNED') as assigned,
                count(*) filter (where g.status = 'IN_PROGRESS') as in_progress,
                count(*) filter (where g.status = 'RESOLVED') as resolved,
                count(*) filter (where g.status = 'REOPENED') as reopened,
                count(*) filter (where g.status not in ('RESOLVED','CLOSED','REJECTED') and sla.due_at < now()) as overdue
            from foundation.grievances g
            left join foundation.sla_records sla on sla.grievance_id = g.id
            where g.department_id = ? and g.soft_deleted = false
            """, deptId);

        var complaints = db.queryForList("""
            select g.id, g.public_ref, g.title, g.status, g.severity, g.ward_id, g.created_at, sla.due_at as sla_due_at
            from foundation.grievances g
            left join foundation.sla_records sla on sla.grievance_id = g.id
            where g.department_id = ? and g.soft_deleted = false
            order by g.created_at desc
            limit 50
            """, deptId);

        return ApiResponse.ok(Map.of("department", dept, "stats", stats, "complaints", complaints));
    }

    @GetMapping("/officer/work-orders")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<Map<String, Object>>> officerWorkOrders() {
        UUID userId = access.currentUserId();
        var rows = db.queryForList("""
            select g.id, g.public_ref, g.title, g.status, g.severity, q.queue_state, q.position_seq, sla.due_at as sla_due_at
            from foundation.grievances g
            join foundation.officer_assignments oa on oa.department_id = g.department_id
            join foundation.officer_profiles op on op.id = oa.officer_id and op.user_id = ?
            left join foundation.complaint_queues q on q.grievance_id = g.id
            left join foundation.sla_records sla on sla.grievance_id = g.id
            where g.soft_deleted = false and g.status not in ('RESOLVED','CLOSED','REJECTED')
            order by g.created_at desc
            limit 50
            """, userId);
        return ApiResponse.ok(rows);
    }

    // ---------------- CENTRAL ADMIN PORTAL ----------------

    @GetMapping("/admin/dashboard")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<Map<String, Object>> adminDashboard(@RequestParam(defaultValue = "30d") String range) {
        requireAnyRole(access.currentUserId(), ADMIN_ROLES);
        String intervalSql = switch (range) {
            case "1d", "today" -> "1 day";
            case "7d" -> "7 days";
            case "90d" -> "90 days";
            case "1y" -> "365 days";
            default -> "30 days";
        };
        var overview = db.queryForMap("""
            select
                (select count(*) from foundation.departments) as total_departments,
                (select count(*) from foundation.departments where active = true) as active_departments,
                (select count(distinct user_id) from foundation.user_role_assignments ura
                    join foundation.roles r on r.id = ura.role_id where r.code = 'CITIZEN') as total_citizens,
                (select count(distinct op.user_id) from foundation.officer_assignments oa
                    join foundation.officer_profiles op on op.id = oa.officer_id
                    join foundation.users u on u.id = op.user_id where u.status = 'ACTIVE') as active_officers,
                count(*) as total_complaints,
                count(*) filter (where g.status in ('SUBMITTED','PENDING_ROUTING','QUEUED','UNDER_REVIEW')) as pending,
                count(*) filter (where g.status = 'IN_PROGRESS') as in_progress,
                count(*) filter (where g.status = 'RESOLVED') as resolved,
                count(*) filter (where g.status = 'REOPENED') as reopened,
                count(*) filter (where g.status not in ('RESOLVED','CLOSED','REJECTED') and sla.due_at < now()) as overdue
            from foundation.grievances g
            left join foundation.sla_records sla on sla.grievance_id = g.id
            where g.soft_deleted = false and g.created_at >= now() - cast(? as interval)
            """, intervalSql);

        var departments = db.queryForList("""
            select d.id, d.code, d.name, d.active,
                count(g.id) as total,
                count(g.id) filter (where g.status in ('SUBMITTED','PENDING_ROUTING','QUEUED','UNDER_REVIEW')) as pending,
                count(g.id) filter (where g.status = 'IN_PROGRESS') as in_progress,
                count(g.id) filter (where g.status = 'RESOLVED') as resolved,
                count(g.id) filter (where g.status not in ('RESOLVED','CLOSED','REJECTED') and sla.due_at < now()) as overdue
            from foundation.departments d
            left join foundation.grievances g on g.department_id = d.id
                and g.soft_deleted = false and g.created_at >= now() - cast(? as interval)
            left join foundation.sla_records sla on sla.grievance_id = g.id
            group by d.id, d.code, d.name, d.active
            order by d.name asc
            """, intervalSql);

        return ApiResponse.ok(Map.of("range", range, "overview", overview, "departments", departments));
    }

    @GetMapping("/admin/departments")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<Map<String, Object>>> adminDepartments() {
        requireAnyRole(access.currentUserId(), ADMIN_ROLES);
        return ApiResponse.ok(db.queryForList("""
            select id, municipality_id, code, name, description, active
            from foundation.departments order by name asc
            """));
    }

    @PostMapping("/admin/departments")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createDepartment(@Valid @RequestBody CreateDeptReq req) {
        UUID actorId = access.currentUserId();
        requireAnyRole(actorId, ADMIN_ROLES);
        UUID muniId = db.queryForObject("select id from foundation.municipalities where code = 'NWMC' limit 1", UUID.class);
        UUID id = UUID.randomUUID();
        String normCode = req.code().strip().toUpperCase().replaceAll("[^A-Z0-9_]", "_");
        db.update("""
            insert into foundation.departments(id, municipality_id, code, name, description, active)
            values (?, ?, ?, ?, ?, true)
            """, id, muniId, normCode, req.name().strip(), req.description());
        audit.record(actorId, "HUMAN", "DEPARTMENT_CREATED", "DEPARTMENT", id, normCode);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(Map.of("id", id, "code", normCode, "name", req.name().strip())));
    }

    @PatchMapping("/admin/departments/{id}/status")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<Map<String, Object>> toggleDepartment(@PathVariable UUID id, @RequestBody DeptStatusReq req) {
        UUID actorId = access.currentUserId();
        requireAnyRole(actorId, ADMIN_ROLES);
        int updated = db.update("update foundation.departments set active = ? where id = ?", req.active(), id);
        if (updated == 0) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "DEPT_NOT_FOUND", "Department not found");
        }
        audit.record(actorId, "HUMAN", "DEPARTMENT_STATUS_CHANGED", "DEPARTMENT", id, String.valueOf(req.active()));
        return ApiResponse.ok(Map.of("id", id, "active", req.active()));
    }

    @GetMapping("/admin/officers")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<Map<String, Object>>> adminOfficers() {
        requireAnyRole(access.currentUserId(), ADMIN_ROLES);
        return ApiResponse.ok(db.queryForList("""
            select oa.id as assignment_id, op.user_id, op.code as officer_code, u.status as account_status,
                   d.id as department_id, d.code as department_code, d.name as department_name,
                   oa.scope, (u.status = 'ACTIVE') as assignment_active
            from foundation.officer_assignments oa
            join foundation.officer_profiles op on op.id = oa.officer_id
            join foundation.users u on u.id = op.user_id
            left join foundation.departments d on d.id = oa.department_id
            order by op.user_id asc
            limit 100
            """));
    }

    // ---------------- COLLECTOR EXECUTIVE PORTAL ----------------

    @GetMapping("/collector/dashboard")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<Map<String, Object>> collectorDashboard() {
        requireAnyRole(access.currentUserId(), COLLECTOR_ROLES);
        var summary = db.queryForMap("""
            select
                count(*) as total_complaints,
                count(*) filter (where g.severity = 'CRITICAL' and g.status not in ('RESOLVED','CLOSED','REJECTED')) as critical_pending,
                count(*) filter (where g.status not in ('RESOLVED','CLOSED','REJECTED') and sla.due_at < now()) as sla_violations,
                count(*) filter (where g.status = 'RESOLVED') as resolved
            from foundation.grievances g
            left join foundation.sla_records sla on sla.grievance_id = g.id
            where g.soft_deleted = false
            """);
        var deptComparison = db.queryForList("""
            select d.code, d.name,
                count(g.id) as total,
                count(g.id) filter (where g.status = 'RESOLVED') as resolved,
                count(g.id) filter (where g.status not in ('RESOLVED','CLOSED','REJECTED') and sla.due_at < now()) as overdue
            from foundation.departments d
            left join foundation.grievances g on g.department_id = d.id and g.soft_deleted = false
            left join foundation.sla_records sla on sla.grievance_id = g.id
            where d.active = true
            group by d.code, d.name
            order by total desc
            """);
        return ApiResponse.ok(Map.of("summary", summary, "departments", deptComparison));
    }

    @GetMapping("/collector/escalations")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<Map<String, Object>>> collectorEscalations() {
        requireAnyRole(access.currentUserId(), COLLECTOR_ROLES);
        return ApiResponse.ok(db.queryForList("""
            select g.id, g.public_ref, g.title, g.status, g.severity, d.name as department_name, sla.due_at as sla_due_at, g.created_at
            from foundation.grievances g
            left join foundation.departments d on d.id = g.department_id
            left join foundation.sla_records sla on sla.grievance_id = g.id
            where g.soft_deleted = false
              and g.status not in ('RESOLVED','CLOSED','REJECTED')
              and (g.severity = 'CRITICAL' or sla.due_at < now())
            order by g.created_at asc
            limit 50
            """));
    }

    private void requireAnyRole(UUID userId, Set<String> allowed) {
        List<String> roles = db.queryForList("""
            select r.code from foundation.user_role_assignments ura
            join foundation.roles r on r.id = ura.role_id
            where ura.user_id = ?
            """, String.class, userId);
        if (roles.stream().noneMatch(allowed::contains)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "INSUFFICIENT_ROLE", "Access restricted to authorized role");
        }
    }
}
