package com.janaseva.grievance;

import com.janaseva.audit.BusinessAuditService;
import com.janaseva.common.BusinessException;
import com.janaseva.queue.QueueService;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Module 9: Duplicate and spam candidate detection with human-only
 * linking/removal.
 */
@Service
public class DuplicateDetectionService {
    private final JdbcTemplate db;
    private final QueueService queues;
    private final GrievanceService grievances;
    private final BusinessAuditService audit;

    public DuplicateDetectionService(JdbcTemplate db, QueueService queues,
            GrievanceService grievances, BusinessAuditService audit) {
        this.db = db;
        this.queues = queues;
        this.grievances = grievances;
        this.audit = audit;
    }

    public static String normalizeText(String input) {
        if (input == null)
            return "";
        return input.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9\\s]", " ").replaceAll("\\s+", " ").strip();
    }

    @Transactional
    public List<UUID> detectCandidates(UUID grievanceId) {
        var rows = db.query("""
                select municipality_id, ward_id, category_id, owner_id, title, description
                from foundation.grievances where id = ? and soft_deleted = false
                """, (rs, n) -> new Object[] {
                rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
                rs.getObject(3, UUID.class), rs.getObject(4, UUID.class),
                rs.getString(5), rs.getString(6)
        }, grievanceId);
        if (rows.isEmpty())
            return List.of();
        Object[] g = rows.getFirst();
        String norm = normalizeText(g[4] + " " + g[5]);

        List<Object[]> peers = db.query("""
                select id, owner_id, title, description from foundation.grievances
                where municipality_id = ? and ward_id = ? and category_id = ? and id <> ?
                  and soft_deleted = false and created_at >= now() - interval '24 hours'
                """, (rs, n) -> new Object[] {
                rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4)
        }, g[0], g[1], g[2], grievanceId);

        List<UUID> flagged = new java.util.ArrayList<>();
        for (Object[] p : peers) {
            UUID peerId = (UUID) p[0];
            String peerNorm = normalizeText(p[2] + " " + p[3]);
            if (norm.equals(peerNorm)) {
                db.update("""
                        insert into foundation.duplicate_flags(
                            grievance_id, candidate_grievance_id, flag_type, similarity_score, source)
                        values (?, ?, 'EXACT_DUPLICATE', 1.0, 'RULE')
                        """, grievanceId, peerId);
                flagged.add(peerId);
            }
        }
        return flagged;
    }

    @Transactional
    public void linkDuplicate(UUID duplicateId, UUID canonicalId, UUID officerId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "DUPLICATE_REASON_REQUIRED",
                    "Duplicate linking reason is mandatory");
        }
        if (duplicateId.equals(canonicalId)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "SELF_DUPLICATE", "Cannot link grievance to itself");
        }
        String prev = db.queryForObject("select status from foundation.grievances where id = ?", String.class,
                duplicateId);
        db.update(
                """
                        update foundation.grievances
                        set status = 'DUPLICATE', soft_deleted = true, delete_reason = ?, version = version + 1, updated_at = now()
                        where id = ?
                        """,
                "Duplicate of " + canonicalId + ": " + reason.strip(), duplicateId);
        queues.removeIfPresent(duplicateId, officerId, "Confirmed duplicate of " + canonicalId);
        grievances.recordHistory(duplicateId, officerId, "OFFICER", "MARKED_DUPLICATE",
                prev, "DUPLICATE", reason.strip());
        audit.record(officerId, "HUMAN", "DUPLICATE_LINKED", "GRIEVANCE", duplicateId, canonicalId.toString());
    }
}
