package com.janaseva.api;

import com.janaseva.application.ApplicationService;
import com.janaseva.auth.rbac.Access;
import com.janaseva.common.ApiResponse;
import com.janaseva.common.BusinessException;
import com.janaseva.common.FeatureFlags;
import com.janaseva.verification.DocumentIntelligenceService;
import com.janaseva.verification.OcrGatewayClient;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1")
@ConditionalOnProperty(name = "jana.features.business-api-enabled", havingValue = "true")
public class ApplicationWorkflowController {
    public record ServiceTypeRef(UUID id, UUID municipalityId, String code, String nameEn, String nameMr,
                                 String nameHi, UUID departmentId, String requiredFields, String requiredDocumentTypes) {}
    public record OfficerDecisionReq(@NotBlank String decision, @NotBlank @Size(max = 256) String reason) {}

    private final JdbcTemplate db;
    private final Access access;
    private final FeatureFlags flags;
    private final ApplicationService applications;
    private final DocumentIntelligenceService docIntelligence;

    public ApplicationWorkflowController(
            JdbcTemplate db,
            Access access,
            FeatureFlags flags,
            ApplicationService applications,
            DocumentIntelligenceService docIntelligence) {
        this.db = db;
        this.access = access;
        this.flags = flags;
        this.applications = applications;
        this.docIntelligence = docIntelligence;
    }

    @GetMapping("/applications/service-types")
    public ApiResponse<List<ServiceTypeRef>> serviceTypes(@RequestParam(required = false) UUID municipalityId) {
        String sql = municipalityId == null
                ? "select id, municipality_id, code, name_en, name_mr, name_hi, department_id, required_fields, required_document_types from foundation.application_service_types where active = true order by name_en asc"
                : "select id, municipality_id, code, name_en, name_mr, name_hi, department_id, required_fields, required_document_types from foundation.application_service_types where active = true and municipality_id = ? order by name_en asc";
        var list = municipalityId == null
                ? db.query(sql, (rs, n) -> new ServiceTypeRef(
                        rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3),
                        rs.getString(4), rs.getString(5), rs.getString(6), rs.getObject(7, UUID.class),
                        rs.getString(8), rs.getString(9)))
                : db.query(sql, (rs, n) -> new ServiceTypeRef(
                        rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3),
                        rs.getString(4), rs.getString(5), rs.getString(6), rs.getObject(7, UUID.class),
                        rs.getString(8), rs.getString(9)), municipalityId);
        return ApiResponse.ok(list);
    }

    @GetMapping("/applications")
    public ApiResponse<List<Map<String, Object>>> myApplications() {
        UUID userId = access.currentUserId();
        var rows = db.queryForList("""
            select a.id, a.public_ref, a.status, a.created_at, s.code as service_code,
                   s.name_en, s.name_mr, s.name_hi
            from foundation.municipal_applications a
            join foundation.application_service_types s on s.id = a.service_type_id
            where a.applicant_id = ?
            order by a.created_at desc
            limit 50
            """, userId);
        return ApiResponse.ok(rows);
    }

    @GetMapping("/applications/{applicationId}")
    public ApiResponse<Map<String, Object>> applicationDetail(@PathVariable UUID applicationId) {
        UUID userId = access.currentUserId();
        var app = applications.getOwned(applicationId, userId);
        var verifications = db.queryForList("""
            select dv.id, dv.document_id, d.document_type, d.original_filename, dv.ocr_outcome,
                   dv.quality_score, dv.quality_issues_json, dv.missing_fields_json,
                   dv.fraud_indicators_json, dv.guru_next_action, dv.citizen_feedback_json,
                   dv.human_decision, dv.decision_reason, dv.occurred_at
            from foundation.document_verifications dv
            join foundation.documents d on d.id = dv.document_id
            where dv.application_id = ?
            order by dv.occurred_at desc
            """, applicationId);
        return ApiResponse.ok(Map.of("application", app, "verifications", verifications));
    }

    @PostMapping("/applications/{applicationId}/submit")
    public ApiResponse<ApplicationService.ApplicationView> submitApplication(
            @PathVariable UUID applicationId,
            @RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey) {
        return ApiResponse.ok(applications.confirmAndSubmit(applicationId, access.currentUserId(), idempotencyKey));
    }

    @PostMapping(value = "/applications/{applicationId}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<DocumentIntelligenceService.VerificationOutcomeView>> uploadAndVerify(
            @PathVariable UUID applicationId,
            @RequestParam(defaultValue = "IDENTITY_PROOF") String documentType,
            @RequestPart("file") MultipartFile file) throws Exception {
        if (!flags.isDocumentUploadEnabled()) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "DOCUMENT_UPLOAD_DISABLED",
                    "Document attachments are temporarily unavailable.");
        }
        var res = docIntelligence.processApplicationDocument(
                access.currentUserId(), applicationId, documentType,
                file.getOriginalFilename(), file.getContentType(), file.getBytes());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(res));
    }

    @PostMapping("/applications/{applicationId}/verify-documents")
    public ApiResponse<OcrGatewayClient.ConsistencyResult> verifyConsistency(@PathVariable UUID applicationId) {
        return ApiResponse.ok(docIntelligence.verifyApplicationConsistency(applicationId, access.currentUserId(), false));
    }

    @GetMapping("/officer/applications")
    @PreAuthorize("@access.directory()")
    public ApiResponse<List<Map<String, Object>>> officerQueue(@RequestParam UUID municipalityId) {
        UUID staffId = access.currentUserId();
        List<UUID> depts = db.queryForList("""
            select department_id from foundation.officer_assignments
            where user_id = ? and municipality_id = ? and active = true and department_id is not null
            """, UUID.class, staffId, municipalityId);
        List<Map<String, Object>> rows = depts.isEmpty()
                ? db.queryForList("""
                    SELECT a.id, a.public_ref, a.status, a.department_id, a.created_at, s.code as service_code, s.name_en
                    FROM foundation.municipal_applications a
                    JOIN foundation.application_service_types s ON s.id = a.service_type_id
                    WHERE a.municipality_id = ?
                    ORDER BY a.created_at DESC LIMIT 50
                    """, municipalityId)
                : db.queryForList("""
                    SELECT a.id, a.public_ref, a.status, a.department_id, a.created_at, s.code as service_code, s.name_en
                    FROM foundation.municipal_applications a
                    JOIN foundation.application_service_types s ON s.id = a.service_type_id
                    WHERE a.municipality_id = ? AND a.department_id = ?
                    ORDER BY a.created_at DESC LIMIT 50
                    """, municipalityId, depts.getFirst());
        return ApiResponse.ok(rows);
    }

    @PostMapping("/officer/applications/{applicationId}/decision")
    @PreAuthorize("@access.directory()")
    public ApiResponse<Map<String, String>> officerDecision(
            @PathVariable UUID applicationId, @Valid @RequestBody OfficerDecisionReq req) {
        applications.decide(applicationId, access.currentUserId(), "HUMAN", req.decision(), req.reason());
        return ApiResponse.ok(Map.of("status", req.decision()));
    }
}
