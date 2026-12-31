package com.janaseva.extensions;

import com.janaseva.audit.BusinessAuditService;
import com.janaseva.common.BusinessException;
import com.janaseva.common.IdempotencyService;
import java.sql.Timestamp;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Extension 01: Live version-controlled municipal policy lifecycle
 * (DRAFT -> VALIDATED -> APPROVED -> ACTIVE -> SUPERSEDED) with Redis cache invalidation.
 */
@Service
public class PolicyLifecycleService {
    private static final Map<String, Set<String>> TRANSITIONS = Map.of(
            "DRAFT", Set.of("VALIDATED"),
            "VALIDATED", Set.of("APPROVED"),
            "APPROVED", Set.of("ACTIVE")
    );
    private static final String REDIS_ACTIVE_KEY = "jana:policy:active:v1";

    private final JdbcTemplate db;
    private final BusinessAuditService audit;
    private final StringRedisTemplate redis;
    private final Clock clock;

    public PolicyLifecycleService(
            JdbcTemplate db,
            BusinessAuditService audit,
            StringRedisTemplate redis,
            Clock clock) {
        this.db = db;
        this.audit = audit;
        this.redis = redis;
        this.clock = clock;
    }

    @Transactional
    public Map<String, Object> createDraft(UUID actorId, String versionLabel, String rulesJson, String migrationRulesJson, String reason) {
        if (versionLabel == null || versionLabel.isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "POLICY_VERSION_REQUIRED", "Policy versionLabel is required");
        }
        String label = versionLabel.strip();
        String rules = (rulesJson == null || rulesJson.isBlank()) ? "{}" : rulesJson;
        String mig = (migrationRulesJson == null || migrationRulesJson.isBlank()) ? "{}" : migrationRulesJson;
        Integer nextRev = db.queryForObject(
                "select coalesce(max(revision_number), 0) + 1 from foundation.policy_snapshots where version_label = ?",
                Integer.class, label);
        int rev = nextRev == null ? 1 : nextRev;
        UUID id = UUID.randomUUID();
        String sha = IdempotencyService.sha256(label + "|" + rev + "|" + rules + "|" + mig);
        db.update("""
            insert into foundation.policy_snapshots(
                id, version_label, revision_number, status, active, content_sha256,
                rules_json, migration_rules_json, correction_reason, created_by)
            values (?, ?, ?, 'DRAFT', false, ?, cast(? as jsonb), cast(? as jsonb), ?, ?)
            """, id, label, rev, sha, rules, mig, reason, actorId);
        audit.record(actorId, "HUMAN", "POLICY_DRAFT_CREATED", "POLICY_SNAPSHOT", id, label + " r" + rev);
        return Map.of("id", id, "versionLabel", label, "revisionNumber", rev, "status", "DRAFT", "contentSha256", sha);
    }

    @Transactional
    public Map<String, Object> transition(UUID actorId, UUID snapshotId, String targetStatus) {
        var rows = db.queryForList(
                "select id, version_label, revision_number, status, active from foundation.policy_snapshots where id = ? for update",
                snapshotId);
        if (rows.isEmpty()) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "POLICY_NOT_FOUND", "Policy snapshot not found");
        }
        var row = rows.getFirst();
        String current = String.valueOf(row.get("status"));
        if (!TRANSITIONS.getOrDefault(current, Set.of()).contains(targetStatus)) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVALID_POLICY_TRANSITION",
                    "Cannot transition policy from " + current + " to " + targetStatus);
        }
        if ("APPROVED".equals(targetStatus)) {
            db.update("update foundation.policy_snapshots set status = 'APPROVED', approved_by = ? where id = ?",
                    actorId, snapshotId);
        } else if ("ACTIVE".equals(targetStatus)) {
            db.update("update foundation.policy_snapshots set active = false, status = 'SUPERSEDED' where active = true");
            db.update("update foundation.policy_snapshots set status = 'ACTIVE', active = true, activated_at = ? where id = ?",
                    Timestamp.from(clock.instant()), snapshotId);
            invalidateCache();
        } else {
            db.update("update foundation.policy_snapshots set status = ? where id = ?", targetStatus, snapshotId);
        }
        audit.record(actorId, "HUMAN", "POLICY_" + targetStatus, "POLICY_SNAPSHOT", snapshotId,
                row.get("version_label") + " r" + row.get("revision_number"));
        return Map.of("id", snapshotId, "status", targetStatus, "active", "ACTIVE".equals(targetStatus));
    }

    public List<Map<String, Object>> listVersions() {
        return db.queryForList("""
            select id as policy_version_id, version_label, revision_number, status, active,
                   content_sha256, correction_reason, activated_at, created_at
            from foundation.policy_snapshots
            order by created_at desc
            limit 50
            """);
    }

    public Map<String, Object> getActivePolicy() {
        var rows = db.queryForList("""
            select id, version_label, revision_number, status, content_sha256, rules_json::text as rules_json, activated_at
            from foundation.policy_snapshots
            where active = true
            limit 1
            """);
        if (rows.isEmpty()) {
            return Map.of("active", false, "versionLabel", "V1-DEFAULT");
        }
        var row = rows.getFirst();
        return Map.of(
                "active", true,
                "id", row.get("id"),
                "versionLabel", row.get("version_label"),
                "revisionNumber", row.get("revision_number"),
                "contentSha256", row.get("content_sha256"),
                "rulesJson", row.get("rules_json"),
                "activatedAt", row.get("activated_at")
        );
    }

    private void invalidateCache() {
        try {
            redis.delete(REDIS_ACTIVE_KEY);
        } catch (RuntimeException ignored) {
            // PostgreSQL remains authoritative if Redis is temporarily unreachable.
        }
    }
}
