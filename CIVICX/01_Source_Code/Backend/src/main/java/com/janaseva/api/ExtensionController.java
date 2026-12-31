package com.janaseva.api;

import com.janaseva.auth.rbac.Access;
import com.janaseva.common.ApiResponse;
import com.janaseva.common.AppLanguage;
import com.janaseva.common.BusinessException;
import com.janaseva.common.IdempotencyService;
import com.janaseva.extensions.AdversarialInputGuard;
import com.janaseva.extensions.EvidenceVerificationService;
import com.janaseva.extensions.HotspotDetectionService;
import com.janaseva.extensions.IncidentDependencyService;
import com.janaseva.extensions.PolicyLifecycleService;
import com.janaseva.extensions.SlaEscalationService;
import com.janaseva.grievance.GrievanceService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class ExtensionController {
    public record PolicyDraftReq(@NotBlank String versionLabel, String rulesJson, String migrationRulesJson, String reason) {}
    public record PolicyTransitionReq(@NotBlank String targetStatus) {}
    public record WorkOrderReq(@NotNull UUID grievanceId, @NotNull UUID departmentId, String severity) {}
    public record DependencyReq(@NotNull UUID workOrderId, @NotNull UUID dependsOnWorkOrderId) {}
    public record TransferReq(@NotNull UUID toDepartmentId, @NotBlank @Size(max = 512) String reason) {}
    public record CaptureSessionReq(@NotNull UUID grievanceId, UUID workOrderId) {}
    public record EvidenceMetaReq(
            @NotNull UUID captureSessionId,
            @NotBlank String nonce,
            @NotBlank @Pattern(regexp = "^[a-f0-9]{64}$") String sha256,
            @NotBlank String mediaType,
            long sizeBytes,
            Integer durationSec,
            Double latitude,
            Double longitude,
            Double accuracyMeters) {}
    public record VerdictReq(boolean satisfied, String disputeReason) {}
    public record IdempotentGrievanceReq(
            @NotBlank @Size(max = 128) String clientSubmissionId,
            @NotNull UUID municipalityId,
            @NotNull UUID wardId,
            @NotNull UUID categoryId,
            @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 4000) String description,
            String language,
            String locationText,
            Double latitude,
            Double longitude) {}

    private static final Set<String> ADMIN_ROLES = Set.of("MUNICIPAL_ADMIN", "SECURITY_ADMIN", "SUPER_ADMIN");

    private final PolicyLifecycleService policyService;
    private final AdversarialInputGuard inputGuard;
    private final IncidentDependencyService dependencyService;
    private final EvidenceVerificationService evidenceService;
    private final HotspotDetectionService hotspotService;
    private final SlaEscalationService escalationService;
    private final GrievanceService grievanceService;
    private final JdbcTemplate db;
    private final Access access;

    public ExtensionController(
            PolicyLifecycleService policyService,
            AdversarialInputGuard inputGuard,
            IncidentDependencyService dependencyService,
            EvidenceVerificationService evidenceService,
            HotspotDetectionService hotspotService,
            SlaEscalationService escalationService,
            GrievanceService grievanceService,
            JdbcTemplate db,
            Access access) {
        this.policyService = policyService;
        this.inputGuard = inputGuard;
        this.dependencyService = dependencyService;
        this.evidenceService = evidenceService;
        this.hotspotService = hotspotService;
        this.escalationService = escalationService;
        this.grievanceService = grievanceService;
        this.db = db;
        this.access = access;
    }

    // --- Extension 01: Live Policy Lifecycle ---

    @GetMapping("/reference/policy/active")
    public ApiResponse<Map<String, Object>> activePolicy() {
        return ApiResponse.ok(policyService.getActivePolicy());
    }

    @GetMapping("/admin/policies/versions")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<Map<String, Object>>> policyVersions() {
        requireAdmin(access.currentUserId());
        return ApiResponse.ok(policyService.listVersions());
    }

    @PostMapping("/admin/policies/draft")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createPolicyDraft(@Valid @RequestBody PolicyDraftReq req) {
        UUID actorId = access.currentUserId();
        requireAdmin(actorId);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                policyService.createDraft(actorId, req.versionLabel(), req.rulesJson(), req.migrationRulesJson(), req.reason())));
    }

    @PostMapping("/admin/policies/{id}/transition")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<Map<String, Object>> transitionPolicy(@PathVariable UUID id, @Valid @RequestBody PolicyTransitionReq req) {
        UUID actorId = access.currentUserId();
        requireAdmin(actorId);
        return ApiResponse.ok(policyService.transition(actorId, id, req.targetStatus()));
    }

    // --- Extension 03: Department Work Orders, Dependencies & Hand-off Loops ---

    @PostMapping("/officer/work-orders")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createWorkOrder(@Valid @RequestBody WorkOrderReq req) {
        UUID actorId = access.currentUserId();
        requireStaff(actorId);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                dependencyService.createWorkOrder(actorId, req.grievanceId(), req.departmentId(), req.severity())));
    }

    @PostMapping("/officer/work-orders/dependencies")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> addDependency(@Valid @RequestBody DependencyReq req) {
        UUID actorId = access.currentUserId();
        requireStaff(actorId);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                dependencyService.addDependency(actorId, req.workOrderId(), req.dependsOnWorkOrderId())));
    }

    @PostMapping("/officer/work-orders/{id}/transfer")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<Map<String, Object>> requestTransfer(@PathVariable UUID id, @Valid @RequestBody TransferReq req) {
        UUID actorId = access.currentUserId();
        requireStaff(actorId);
        return ApiResponse.ok(dependencyService.requestTransfer(actorId, id, req.toDepartmentId(), req.reason()));
    }

    @PostMapping("/officer/work-orders/transfers/{transferId}/accept")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<Map<String, Object>> acceptTransfer(@PathVariable UUID transferId) {
        UUID actorId = access.currentUserId();
        requireStaff(actorId);
        return ApiResponse.ok(dependencyService.acceptTransfer(actorId, transferId));
    }

    // --- Extension 04: Evidence Capture Sessions, Metadata & Citizen Satisfaction ---

    @PostMapping("/officer/evidence/capture-session")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> issueCaptureSession(@Valid @RequestBody CaptureSessionReq req) {
        UUID officerId = access.currentUserId();
        requireStaff(officerId);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                evidenceService.issueCaptureSession(officerId, req.grievanceId(), req.workOrderId())));
    }

    @PostMapping("/officer/evidence/metadata")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> recordEvidenceMetadata(@Valid @RequestBody EvidenceMetaReq req) {
        UUID officerId = access.currentUserId();
        requireStaff(officerId);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                evidenceService.recordEvidenceMetadata(
                        officerId, req.captureSessionId(), req.nonce(), req.sha256(), req.mediaType(),
                        req.sizeBytes(), req.durationSec(), req.latitude(), req.longitude(), req.accuracyMeters())));
    }

    @PostMapping("/citizen/grievances/{id}/verdict")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<Map<String, Object>> submitCitizenVerdict(@PathVariable UUID id, @Valid @RequestBody VerdictReq req) {
        UUID citizenId = access.currentUserId();
        return ApiResponse.ok(evidenceService.submitCitizenVerdict(citizenId, id, req.satisfied(), req.disputeReason()));
    }

    // --- Extension 05: Offline-First Idempotent Submission (with Ext 02 Adversarial Guard) ---

    @PostMapping("/citizen/grievances/idempotent")
    @PreAuthorize("isAuthenticated()")
    @Transactional
    public ApiResponse<Map<String, Object>> submitIdempotent(@Valid @RequestBody IdempotentGrievanceReq req) {
        UUID citizenId = access.currentUserId();
        String actorScope = "CITIZEN:" + citizenId;
        var guard = inputGuard.inspectAndSanitize(citizenId, actorScope, req.description());
        String cleanDesc = guard.sanitizedText();
        String payloadHash = IdempotencyService.sha256(
                req.municipalityId() + "|" + req.wardId() + "|" + req.categoryId() + "|" + req.title().strip() + "|" + cleanDesc);

        var existing = db.queryForList("""
            select payload_hash, grievance_id, public_ref
            from foundation.submission_idempotency
            where actor_scope = ? and client_submission_id = ?
            """, actorScope, req.clientSubmissionId().strip());
        if (!existing.isEmpty()) {
            var row = existing.getFirst();
            if (!payloadHash.equals(row.get("payload_hash"))) {
                throw new BusinessException(HttpStatus.CONFLICT, "IDEMPOTENCY_CONFLICT",
                        "Client submission ID already used with different complaint content.");
            }
            return ApiResponse.ok(Map.of(
                    "grievanceId", row.get("grievance_id"),
                    "publicRef", row.get("public_ref"),
                    "deduplicated", true,
                    "suspiciousInputSanitized", guard.suspicious()));
        }

        AppLanguage lang = req.language() == null ? AppLanguage.EN : AppLanguage.valueOf(req.language().strip().toUpperCase());
        var created = grievanceService.submit(
                new GrievanceService.SubmitCommand(
                        req.municipalityId(), req.wardId(), req.categoryId(), null,
                        citizenId, "CITIZEN", null,
                        req.title().strip(), cleanDesc, "TEXT", lang,
                        req.locationText(), req.latitude(), req.longitude(), "[]",
                        null, null, null),
                req.clientSubmissionId().strip());

        db.update("""
            insert into foundation.submission_idempotency(actor_scope, client_submission_id, payload_hash, grievance_id, public_ref)
            values (?, ?, ?, ?, ?)
            """, actorScope, req.clientSubmissionId().strip(), payloadHash, created.id(), created.publicRef());

        return ApiResponse.ok(Map.of(
                "grievanceId", created.id(),
                "publicRef", created.publicRef(),
                "deduplicated", false,
                "suspiciousInputSanitized", guard.suspicious()));
    }

    // --- Extension 06: Recurring Hotspots ---

    @GetMapping("/officer/hotspots")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<Map<String, Object>>> hotspots(
            @RequestParam(defaultValue = "2") int minReports,
            @RequestParam(defaultValue = "180") int windowDays) {
        requireStaff(access.currentUserId());
        return ApiResponse.ok(hotspotService.detectHotspots(minReports, windowDays));
    }

    // --- Extension 07: SLA Escalations & Catch-up ---

    @GetMapping("/officer/sla/escalations")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<Map<String, Object>>> slaEscalations() {
        requireStaff(access.currentUserId());
        return ApiResponse.ok(escalationService.listEscalations());
    }

    @PostMapping("/officer/sla/escalations/{grievanceId}/acknowledge")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<Map<String, Object>> acknowledgeEscalation(
            @PathVariable UUID grievanceId, @RequestParam(defaultValue = "2") int level) {
        UUID actorId = access.currentUserId();
        requireStaff(actorId);
        return ApiResponse.ok(escalationService.acknowledge(actorId, grievanceId, level));
    }

    @PostMapping("/admin/sla/run-catchup")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<Map<String, Object>> runSlaCatchup() {
        requireAdmin(access.currentUserId());
        int count = escalationService.runEscalationCatchup();
        return ApiResponse.ok(Map.of("escalatedCount", count));
    }

    private void requireAdmin(UUID userId) {
        List<String> roles = db.queryForList("""
            select r.code from foundation.user_role_assignments ura
            join foundation.roles r on r.id = ura.role_id
            where ura.user_id = ?
            """, String.class, userId);
        if (roles.stream().noneMatch(ADMIN_ROLES::contains)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "INSUFFICIENT_ROLE", "Administrator role required");
        }
    }

    private void requireStaff(UUID userId) {
        List<String> roles = db.queryForList("""
            select r.code from foundation.user_role_assignments ura
            join foundation.roles r on r.id = ura.role_id
            where ura.user_id = ?
            """, String.class, userId);
        if (roles.isEmpty() || roles.stream().allMatch("CITIZEN"::equals)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "INSUFFICIENT_ROLE", "Staff role required");
        }
    }
}
