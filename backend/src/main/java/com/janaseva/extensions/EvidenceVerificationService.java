package com.janaseva.extensions;

import com.janaseva.audit.BusinessAuditService;
import com.janaseva.common.BusinessException;
import com.janaseva.common.FeatureFlags;
import com.janaseva.workflow.ComplaintWorkflowService;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Extension 04: Field evidence capture session (one-time nonce), SHA-256 + GPS metadata
 * validation, and citizen resolution verification / dispute reopening.
 */
@Service
public class EvidenceVerificationService {
    private static final double MAX_DISTANCE_METERS = 500.0;
    private static final double MAX_ACCURACY_METERS = 150.0;

    private final JdbcTemplate db;
    private final FeatureFlags flags;
    private final ComplaintWorkflowService workflow;
    private final BusinessAuditService audit;
    private final Clock clock;

    public EvidenceVerificationService(
            JdbcTemplate db,
            FeatureFlags flags,
            ComplaintWorkflowService workflow,
            BusinessAuditService audit,
            Clock clock) {
        this.db = db;
        this.flags = flags;
        this.workflow = workflow;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional
    public Map<String, Object> issueCaptureSession(UUID officerId, UUID grievanceId, UUID workOrderId) {
        UUID sessionId = UUID.randomUUID();
        String nonce = UUID.randomUUID().toString().replace("-", "");
        Instant expires = clock.instant().plusSeconds(900);
        db.update("""
            insert into foundation.evidence_capture_sessions(id, grievance_id, work_order_id, officer_id, nonce, status, expires_at)
            values (?, ?, ?, ?, ?, 'ISSUED', ?)
            """, sessionId, grievanceId, workOrderId, officerId, nonce, Timestamp.from(expires));
        return Map.of("captureSessionId", sessionId, "nonce", nonce, "expiresAt", expires.toString());
    }

    @Transactional
    public Map<String, Object> recordEvidenceMetadata(
            UUID officerId,
            UUID captureSessionId,
            String nonce,
            String sha256,
            String mediaType,
            long sizeBytes,
            Integer durationSec,
            Double latitude,
            Double longitude,
            Double accuracyMeters) {
        if (!flags.isDocumentUploadEnabled()) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "EVIDENCE_UPLOAD_DISABLED",
                    "Live media evidence uploads are disabled until malware scanning is provisioned.");
        }
        var sessions = db.queryForList("""
            select grievance_id, officer_id, nonce, status, expires_at
            from foundation.evidence_capture_sessions
            where id = ? for update
            """, captureSessionId);
        if (sessions.isEmpty()) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "CAPTURE_SESSION_NOT_FOUND", "Capture session not found");
        }
        var s = sessions.getFirst();
        if (!officerId.equals(s.get("officer_id")) || !nonce.equals(s.get("nonce"))) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "INVALID_CAPTURE_SESSION", "Capture session mismatch");
        }
        if (!"ISSUED".equals(s.get("status"))) {
            throw new BusinessException(HttpStatus.CONFLICT, "CAPTURE_SESSION_REUSED", "Capture session already used or expired");
        }
        Instant expiresAt = ((Timestamp) s.get("expires_at")).toInstant();
        if (clock.instant().isAfter(expiresAt)) {
            db.update("update foundation.evidence_capture_sessions set status = 'EXPIRED' where id = ?", captureSessionId);
            throw new BusinessException(HttpStatus.GONE, "CAPTURE_SESSION_EXPIRED", "Capture session expired");
        }

        UUID grievanceId = (UUID) s.get("grievance_id");
        String flag = evaluateGpsFlag(grievanceId, latitude, longitude, accuracyMeters);

        UUID id = UUID.randomUUID();
        db.update("update foundation.evidence_capture_sessions set status = 'USED' where id = ?", captureSessionId);
        db.update("""
            insert into foundation.resolution_evidence_metadata(
                id, grievance_id, capture_session_id, officer_id, sha256, media_type,
                size_bytes, duration_sec, latitude, longitude, accuracy_m, verification_flag)
            values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, id, grievanceId, captureSessionId, officerId, sha256, mediaType,
                sizeBytes, durationSec, latitude, longitude, accuracyMeters, flag);
        audit.record(officerId, "HUMAN", "EVIDENCE_METADATA_RECORDED", "GRIEVANCE", grievanceId, flag);
        return Map.of("evidenceId", id, "grievanceId", grievanceId, "verificationFlag", flag);
    }

    @Transactional
    public Map<String, Object> submitCitizenVerdict(UUID citizenId, UUID grievanceId, boolean satisfied, String disputeReason) {
        var rows = db.queryForList("select owner_id, status from foundation.grievances where id = ? for update", grievanceId);
        if (rows.isEmpty()) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "GRIEVANCE_NOT_FOUND", "Grievance not found");
        }
        if (!citizenId.equals(rows.getFirst().get("owner_id"))) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "NOT_GRIEVANCE_OWNER", "Only the complaint owner can verify resolution");
        }
        if (!satisfied && (disputeReason == null || disputeReason.isBlank())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "DISPUTE_REASON_REQUIRED", "Dispute reason is required when rejecting resolution");
        }
        String verdict = satisfied ? "SATISFIED" : "DISSATISFIED";
        db.update("""
            update foundation.resolution_evidence_metadata
            set citizen_verdict = ?, citizen_dispute_reason = ?, citizen_responded_at = ?
            where grievance_id = ?
            """, verdict, satisfied ? null : disputeReason.strip(), Timestamp.from(clock.instant()), grievanceId);

        if (!satisfied) {
            workflow.transition(grievanceId, citizenId, "CITIZEN", "REOPENED", disputeReason.strip());
        }
        audit.record(citizenId, "HUMAN", "CITIZEN_RESOLUTION_" + verdict, "GRIEVANCE", grievanceId, verdict);
        return Map.of("grievanceId", grievanceId, "verdict", verdict, "reopened", !satisfied);
    }

    private String evaluateGpsFlag(UUID grievanceId, Double lat, Double lon, Double acc) {
        if (acc != null && acc > MAX_ACCURACY_METERS) {
            return "LOW_ACCURACY_REVIEW";
        }
        if (lat == null || lon == null) {
            return "VERIFIED_METADATA";
        }
        var g = db.queryForMap("select latitude, longitude from foundation.grievances where id = ?", grievanceId);
        if (g.get("latitude") instanceof Number gLat && g.get("longitude") instanceof Number gLon) {
            double dist = haversineMeters(gLat.doubleValue(), gLon.doubleValue(), lat, lon);
            if (dist > MAX_DISTANCE_METERS) {
                return "GPS_MISMATCH_REVIEW";
            }
        }
        return "VERIFIED_METADATA";
    }

    public static double haversineMeters(double lat1, double lon1, double lat2, double lon2) {
        double r = 6_371_000.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
