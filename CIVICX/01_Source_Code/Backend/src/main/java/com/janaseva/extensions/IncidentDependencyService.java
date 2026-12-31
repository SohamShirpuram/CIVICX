package com.janaseva.extensions;

import com.janaseva.audit.BusinessAuditService;
import com.janaseva.common.BusinessException;
import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Extension 03: Departmental work-order dependency graph (DAG with cycle detection)
 * and hand-off loop prevention (mandatory reason, circular/repeated transfer escalation).
 */
@Service
public class IncidentDependencyService {
    private static final int MAX_TRANSFERS_BEFORE_ESCALATION = 2;

    private final JdbcTemplate db;
    private final BusinessAuditService audit;

    public IncidentDependencyService(JdbcTemplate db, BusinessAuditService audit) {
        this.db = db;
        this.audit = audit;
    }

    @Transactional
    public Map<String, Object> createWorkOrder(UUID actorId, UUID grievanceId, UUID departmentId, String severity) {
        UUID id = UUID.randomUUID();
        String sev = (severity == null || severity.isBlank()) ? "MODERATE" : severity.strip().toUpperCase();
        db.update("""
            insert into foundation.department_work_orders(id, grievance_id, department_id, status, severity)
            values (?, ?, ?, 'PENDING', ?)
            """, id, grievanceId, departmentId, sev);
        audit.record(actorId, "HUMAN", "WORK_ORDER_CREATED", "WORK_ORDER", id, grievanceId.toString());
        return Map.of("id", id, "grievanceId", grievanceId, "departmentId", departmentId, "status", "PENDING");
    }

    @Transactional
    public Map<String, Object> addDependency(UUID actorId, UUID workOrderId, UUID dependsOnWorkOrderId) {
        if (workOrderId.equals(dependsOnWorkOrderId)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "CIRCULAR_DEPENDENCY", "Work order cannot depend on itself");
        }
        // BFS/DFS from dependsOnWorkOrderId to see if it transitively reaches workOrderId
        Set<UUID> visited = new HashSet<>();
        ArrayDeque<UUID> queue = new ArrayDeque<>();
        queue.add(dependsOnWorkOrderId);
        while (!queue.isEmpty()) {
            UUID cur = queue.poll();
            if (cur.equals(workOrderId)) {
                throw new BusinessException(HttpStatus.CONFLICT, "CIRCULAR_DEPENDENCY",
                        "Adding this dependency would create a circular dependency graph");
            }
            if (!visited.add(cur)) continue;
            List<UUID> parents = db.queryForList(
                    "select depends_on_work_order_id from foundation.work_order_dependencies where work_order_id = ?",
                    UUID.class, cur);
            queue.addAll(parents);
        }
        UUID id = UUID.randomUUID();
        db.update("""
            insert into foundation.work_order_dependencies(id, work_order_id, depends_on_work_order_id)
            values (?, ?, ?)
            """, id, workOrderId, dependsOnWorkOrderId);
        db.update("update foundation.department_work_orders set status = 'BLOCKED', updated_at = now() where id = ? and status = 'PENDING'",
                workOrderId);
        audit.record(actorId, "HUMAN", "WORK_ORDER_DEPENDENCY_ADDED", "WORK_ORDER", workOrderId, dependsOnWorkOrderId.toString());
        return Map.of("id", id, "workOrderId", workOrderId, "dependsOnWorkOrderId", dependsOnWorkOrderId);
    }

    @Transactional
    public Map<String, Object> requestTransfer(UUID actorId, UUID workOrderId, UUID toDepartmentId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "TRANSFER_REASON_REQUIRED", "Transfer reason is mandatory");
        }
        var rows = db.queryForList(
                "select department_id, transfer_count, status from foundation.department_work_orders where id = ? for update",
                workOrderId);
        if (rows.isEmpty()) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "WORK_ORDER_NOT_FOUND", "Work order not found");
        }
        UUID fromDeptId = (UUID) rows.getFirst().get("department_id");
        int transfers = ((Number) rows.getFirst().get("transfer_count")).intValue();

        Integer circularCount = db.queryForObject("""
            select count(*) from foundation.work_order_transfers
            where work_order_id = ? and (from_department_id = ? or to_department_id = ?)
            """, Integer.class, workOrderId, toDepartmentId, toDepartmentId);

        boolean loopDetected = transfers >= MAX_TRANSFERS_BEFORE_ESCALATION || (circularCount != null && circularCount > 0);
        UUID transferId = UUID.randomUUID();
        String transferStatus = loopDetected ? "ESCALATED" : "PENDING";

        db.update("""
            insert into foundation.work_order_transfers(
                id, work_order_id, from_department_id, to_department_id, requested_by, reason, status)
            values (?, ?, ?, ?, ?, ?, ?)
            """, transferId, workOrderId, fromDeptId, toDepartmentId, actorId, reason.strip(), transferStatus);

        if (loopDetected) {
            db.update("update foundation.department_work_orders set status = 'ESCALATED', updated_at = now() where id = ?",
                    workOrderId);
            audit.record(actorId, "HUMAN", "HANDOFF_LOOP_ESCALATED", "WORK_ORDER", workOrderId, reason.strip());
            throw new BusinessException(HttpStatus.CONFLICT, "HANDOFF_LOOP_ESCALATED",
                    "Repeated or circular transfer detected; work order escalated to supervisor while current owner remains accountable.");
        }

        audit.record(actorId, "HUMAN", "WORK_ORDER_TRANSFER_REQUESTED", "WORK_ORDER", workOrderId, toDepartmentId.toString());
        return Map.of("transferId", transferId, "status", "PENDING", "workOrderId", workOrderId);
    }

    @Transactional
    public Map<String, Object> acceptTransfer(UUID actorId, UUID transferId) {
        var rows = db.queryForList(
                "select work_order_id, to_department_id, status from foundation.work_order_transfers where id = ? for update",
                transferId);
        if (rows.isEmpty()) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "TRANSFER_NOT_FOUND", "Transfer request not found");
        }
        if (!"PENDING".equals(rows.getFirst().get("status"))) {
            throw new BusinessException(HttpStatus.CONFLICT, "TRANSFER_NOT_PENDING", "Transfer is not in PENDING state");
        }
        UUID workOrderId = (UUID) rows.getFirst().get("work_order_id");
        UUID toDept = (UUID) rows.getFirst().get("to_department_id");
        db.update("update foundation.work_order_transfers set status = 'ACCEPTED' where id = ?", transferId);
        db.update("""
            update foundation.department_work_orders
            set department_id = ?, transfer_count = transfer_count + 1, updated_at = now()
            where id = ?
            """, toDept, workOrderId);
        audit.record(actorId, "HUMAN", "WORK_ORDER_TRANSFER_ACCEPTED", "WORK_ORDER", workOrderId, toDept.toString());
        return Map.of("transferId", transferId, "status", "ACCEPTED", "workOrderId", workOrderId);
    }
}
