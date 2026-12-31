package com.janaseva.extensions;

import com.janaseva.audit.BusinessAuditService;
import com.janaseva.common.OutboxService;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Extension 07: Persistent SLA deadline catch-up, startup recovery,
 * multi-level escalation hierarchy (1 Officer -> 2 Section Head -> 3 Dept Head -> 4 Municipal Admin),
 * and non-destructive acknowledgement.
 */
@Service
public class SlaEscalationService {
    private static final Map<Integer, String> LEVEL_ROLES = Map.of(
            1, "OFFICER",
            2, "SECTION_HEAD",
            3, "DEPARTMENT_HEAD",
            4, "MUNICIPAL_ADMIN"
    );

    private final JdbcTemplate db;
    private final OutboxService outbox;
    private final BusinessAuditService audit;
    private final Clock clock;

    public SlaEscalationService(JdbcTemplate db, OutboxService outbox, BusinessAuditService audit, Clock clock) {
        this.db = db;
        this.outbox = outbox;
        this.audit = audit;
        this.clock = clock;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onStartupCatchup() {
        try {
            runEscalationCatchup();
        } catch (RuntimeException ignored) {
            // Do not block startup if DB is not yet migrated in isolated unit contexts.
        }
    }

    @Scheduled(fixedDelay = 300_000)
    public void scheduledCatchup() {
        runEscalationCatchup();
    }

    @Transactional
    public int runEscalationCatchup() {
        Instant now = clock.instant();
        var dueRows = db.queryForList("""
            select s.grievance_id, s.due_at, s.escalation_at, s.breached
            from foundation.sla_records s
            join foundation.grievances g on g.id = s.grievance_id
            where s.resolved_at is null
              and s.paused_at is null
              and g.soft_deleted = false
              and g.status not in ('RESOLVED','CLOSED','REJECTED','CANCELLED')
              and s.escalation_at <= ?
            order by s.escalation_at asc
            limit 50
            for update of s skip locked
            """, Timestamp.from(now));

        int count = 0;
        for (var r : dueRows) {
            UUID grievanceId = (UUID) r.get("grievance_id");
            Instant dueAt = ((Timestamp) r.get("due_at")).toInstant();
            boolean isBreached = now.isAfter(dueAt);
            int level = isBreached ? 3 : 2;
            String role = LEVEL_ROLES.get(level);

            int inserted = db.update("""
                insert into foundation.sla_escalations(id, grievance_id, level, target_role, breached)
                values (?, ?, ?, ?, ?)
                on conflict (grievance_id, level) do nothing
                """, UUID.randomUUID(), grievanceId, level, role, isBreached);

            if (isBreached) {
                db.update("update foundation.sla_records set breached = true, escalated = true, version = version + 1 where grievance_id = ?",
                        grievanceId);
            } else {
                db.update("update foundation.sla_records set escalated = true, version = version + 1 where grievance_id = ? and escalated = false",
                        grievanceId);
            }

            if (inserted == 1) {
                outbox.enqueue("GRIEVANCE", grievanceId, "SLA_ESCALATED_L" + level,
                        "{\"level\":" + level + ",\"targetRole\":\"" + role + "\",\"breached\":" + isBreached + "}");
                count++;
            }
        }
        return count;
    }

    @Transactional
    public Map<String, Object> acknowledge(UUID actorId, UUID grievanceId, int level) {
        int updated = db.update("""
            update foundation.sla_escalations
            set acknowledged_by = ?, acknowledged_at = ?
            where grievance_id = ? and level = ? and acknowledged_at is null
            """, actorId, Timestamp.from(clock.instant()), grievanceId, level);
        audit.record(actorId, "HUMAN", "SLA_ESCALATION_ACKNOWLEDGED", "GRIEVANCE", grievanceId, "L" + level);
        return Map.of("grievanceId", grievanceId, "level", level, "acknowledged", updated > 0);
    }

    public List<Map<String, Object>> listEscalations() {
        return db.queryForList("""
            select e.id, e.grievance_id, g.public_ref, g.title, g.status, e.level, e.target_role,
                   e.breached, e.acknowledged_by, e.acknowledged_at, s.due_at, e.created_at
            from foundation.sla_escalations e
            join foundation.grievances g on g.id = e.grievance_id
            left join foundation.sla_records s on s.grievance_id = e.grievance_id
            order by e.breached desc, e.level desc, e.created_at asc
            limit 50
            """);
    }
}
