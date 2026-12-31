package com.janaseva.verification;

import com.janaseva.ai.GuruGatewayService;
import com.janaseva.application.ApplicationService;
import com.janaseva.audit.BusinessAuditService;
import com.janaseva.common.BusinessException;
import com.janaseva.document.ClamAvClient;
import com.janaseva.document.DocumentService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

/**
 * Orchestrates Document Upload -> Malware Scan -> Python FastAPI OCR -> GURU AI -> PostgreSQL Verification.
 * Never allows OCR or GURU AI to issue legally authoritative application approvals or rejections.
 */
@Service
public class DocumentIntelligenceService {
    public record VerificationOutcomeView(
            UUID verificationId,
            UUID documentId,
            UUID applicationId,
            String documentType,
            String outcome,
            double qualityScore,
            List<String> qualityIssues,
            List<String> missingFields,
            List<String> fraudIndicators,
            String guruNextAction,
            boolean requiresHumanReview,
            Map<String, String> citizenFeedback) {}

    private final JdbcTemplate db;
    private final DocumentService documents;
    private final ClamAvClient clamAv;
    private final OcrGatewayClient ocrClient;
    private final GuruGatewayService guru;
    private final DocumentVerificationService verifications;
    private final ApplicationService applications;
    private final BusinessAuditService audit;
    private final ObjectMapper json;

    public DocumentIntelligenceService(
            JdbcTemplate db,
            DocumentService documents,
            ClamAvClient clamAv,
            OcrGatewayClient ocrClient,
            GuruGatewayService guru,
            DocumentVerificationService verifications,
            ApplicationService applications,
            BusinessAuditService audit,
            ObjectMapper json) {
        this.db = db;
        this.documents = documents;
        this.clamAv = clamAv;
        this.ocrClient = ocrClient;
        this.guru = guru;
        this.verifications = verifications;
        this.applications = applications;
        this.audit = audit;
        this.json = json;
    }

    @Transactional
    public VerificationOutcomeView processApplicationDocument(
            UUID citizenId,
            UUID applicationId,
            String documentType,
            String filename,
            String mimeType,
            byte[] bytes) {
        applications.getOwned(applicationId, citizenId);

        List<String> priorHashes = db.queryForList("""
            select sha256_digest from foundation.documents
            where pipeline = 'APPLICATION' and resource_id = ?
            """, String.class, applicationId);
        String knownHashesCsv = String.join(",", priorHashes);

        var meta = documents.upload(citizenId, "APPLICATION", applicationId, documentType,
                filename, mimeType, bytes, clamAv.scan(bytes));

        var ocr = ocrClient.analyze(bytes, filename, mimeType, documentType, knownHashesCsv);

        String guruSummaryInput = safeJson(Map.of(
                "documentType", ocr.documentType(),
                "extractedFields", ocr.extractedFields(),
                "missingFields", ocr.missingFields(),
                "validationErrors", ocr.validationErrors(),
                "qualityScore", ocr.qualityScore(),
                "qualityIssues", ocr.qualityIssues(),
                "fraudIndicators", ocr.fraudIndicators(),
                "requiresHumanReview", ocr.requiresHumanReview()
        ));
        var aiRes = guru.assess("APPLICATION", applicationId,
                GuruGatewayService.Capability.DOCUMENT_CONSISTENCY, guruSummaryInput);

        String aiRec = switch (ocr.outcome()) {
            case "VALIDATED" -> "RECOMMEND_APPROVE";
            case "RESUBMISSION_REQUIRED" -> "RECOMMEND_REJECT";
            default -> "RECOMMEND_REVIEW";
        };
        String guruNextAction = switch (ocr.outcome()) {
            case "VALIDATED" -> "PROCEED_TO_OFFICER_REVIEW";
            case "RESUBMISSION_REQUIRED" -> "REQUEST_CITIZEN_RESUBMISSION";
            default -> "ESCALATE_MANUAL_VERIFICATION";
        };
        boolean consistencyPassed = "VALIDATED".equals(ocr.outcome());

        UUID verificationId = verifications.recordAiOcrAssessment(
                meta.id(), applicationId, safeJson(ocr.extractedFields()), consistencyPassed, aiRec);

        UUID corr = parseCorrelation();
        db.update("""
            update foundation.document_verifications
            set ocr_outcome = ?,
                quality_score = ?,
                quality_issues_json = ?,
                missing_fields_json = ?,
                fraud_indicators_json = ?,
                guru_next_action = ?,
                citizen_feedback_json = ?,
                ocr_engine = ?,
                correlation_id = ?
            where id = ?
            """,
                ocr.outcome(),
                ocr.qualityScore(),
                safeJson(ocr.qualityIssues()),
                safeJson(ocr.missingFields()),
                safeJson(ocr.fraudIndicators()),
                guruNextAction + "|" + aiRes.status(),
                safeJson(ocr.citizenFeedback()),
                ocr.ocrEngine(),
                corr,
                verificationId);

        if ("RESUBMISSION_REQUIRED".equals(ocr.outcome())) {
            db.update("""
                update foundation.municipal_applications
                set status = 'AWAITING_DOCUMENTS', updated_at = now(), version = version + 1
                where id = ? and status in ('DRAFT','SUBMITTED','UNDER_REVIEW','AWAITING_DOCUMENTS')
                """, applicationId);
        } else if ("MANUAL_VERIFICATION_REQUIRED".equals(ocr.outcome())) {
            db.update("""
                update foundation.municipal_applications
                set status = 'UNDER_REVIEW', updated_at = now(), version = version + 1
                where id = ? and status in ('SUBMITTED','AWAITING_DOCUMENTS')
                """, applicationId);
        }

        audit.record(citizenId, "HUMAN", "APPLICATION_DOCUMENT_OCR_ANALYZED", "APPLICATION", applicationId,
                ocr.outcome() + ":" + ocr.ocrEngine());

        return new VerificationOutcomeView(
                verificationId,
                meta.id(),
                applicationId,
                ocr.documentType(),
                ocr.outcome(),
                ocr.qualityScore(),
                ocr.qualityIssues(),
                ocr.missingFields(),
                ocr.fraudIndicators(),
                guruNextAction,
                ocr.requiresHumanReview(),
                ocr.citizenFeedback());
    }

    public OcrGatewayClient.ConsistencyResult verifyApplicationConsistency(UUID applicationId, UUID actorId, boolean isOfficer) {
        if (!isOfficer) {
            applications.getOwned(applicationId, actorId);
        }
        var rows = db.query("""
            select d.id, d.document_type, d.sha256_digest, dv.ocr_extracted_json
            from foundation.documents d
            left join foundation.document_verifications dv on dv.document_id = d.id
            where d.pipeline = 'APPLICATION' and d.resource_id = ?
            order by d.created_at asc
            """, (rs, n) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("document_id", rs.getObject(1, UUID.class).toString());
            m.put("document_type", rs.getString(2));
            m.put("sha256_digest", rs.getString(3));
            m.put("extracted_fields", parseMap(rs.getString(4)));
            return m;
        }, applicationId);

        if (rows.isEmpty()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "NO_DOCUMENTS", "No documents uploaded for this application");
        }
        return ocrClient.checkConsistency(rows, null);
    }

    private String safeJson(Object val) {
        try {
            return json.writeValueAsString(val);
        } catch (Exception ex) {
            return "{}";
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseMap(String raw) {
        if (raw == null || raw.isBlank()) return Map.of();
        try {
            return json.readValue(raw, Map.class);
        } catch (Exception ex) {
            return Map.of();
        }
    }

    private static UUID parseCorrelation() {
        try {
            return UUID.fromString(java.util.Objects.toString(MDC.get("correlation"), ""));
        } catch (IllegalArgumentException ex) {
            return UUID.randomUUID();
        }
    }
}
