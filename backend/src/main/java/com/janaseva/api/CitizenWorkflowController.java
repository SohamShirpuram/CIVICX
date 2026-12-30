package com.janaseva.api;

import com.janaseva.auth.rbac.Access;
import com.janaseva.common.ApiResponse;
import com.janaseva.common.AppLanguage;
import com.janaseva.document.ClamAvClient;
import com.janaseva.document.DocumentService;
import com.janaseva.draft.DraftService;
import com.janaseva.grievance.GrievanceService;
import com.janaseva.grievance.OfficerComplaintService;
import com.janaseva.notification.NotificationService;
import com.janaseva.search.HybridSearchService;
import com.janaseva.tracking.TrackingService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1")
@ConditionalOnProperty(name = "jana.features.business-api-enabled", havingValue = "true")
public class CitizenWorkflowController {
    private final Access access;
    private final DraftService drafts;
    private final GrievanceService grievances;
    private final OfficerComplaintService officerComplaints;
    private final DocumentService documents;
    private final ClamAvClient clamAv;
    private final NotificationService notifications;
    private final HybridSearchService search;
    private final TrackingService tracking;
    private final JdbcTemplate db;
    private final com.janaseva.common.FeatureFlags flags;
    private final com.janaseva.queue.QueueService queues;

    public CitizenWorkflowController(
            Access access,
            DraftService drafts,
            GrievanceService grievances,
            OfficerComplaintService officerComplaints,
            DocumentService documents,
            ClamAvClient clamAv,
            NotificationService notifications,
            HybridSearchService search,
            TrackingService tracking,
            JdbcTemplate db,
            com.janaseva.common.FeatureFlags flags,
            com.janaseva.queue.QueueService queues) {
        this.access = access;
        this.drafts = drafts;
        this.grievances = grievances;
        this.officerComplaints = officerComplaints;
        this.documents = documents;
        this.clamAv = clamAv;
        this.notifications = notifications;
        this.search = search;
        this.tracking = tracking;
        this.db = db;
        this.flags = flags;
        this.queues = queues;
    }

    public record DraftCreateReq(@NotNull UUID municipalityId, UUID wardId, UUID categoryId,
                                 String title, String description, String locationText, AppLanguage language) {}
    public record DraftEditReq(@NotNull Long version, UUID wardId, UUID categoryId,
                               String title, String description, String locationText) {}
    public record DraftConfirmReq(@NotNull Long version) {}
    public record GrievanceEditReq(@NotBlank String title, @NotBlank String description) {}
    public record GuestTrackReq(@NotBlank String publicRef, @NotBlank String guestToken) {}

    @GetMapping("/citizen/profile")
    public ApiResponse<Map<String, Object>> profile() {
        UUID userId = access.currentUserId();
        var rows = db.queryForList("""
            select u.id, u.status,
                   (select c.display_value from foundation.user_contacts c
                    where c.user_id = u.id and c.kind = 'EMAIL'
                    order by (c.verified_at is not null) desc, c.created_at asc limit 1) as email,
                   exists(select 1 from foundation.user_contacts c
                    where c.user_id = u.id and c.kind = 'EMAIL' and c.verified_at is not null) as email_verified,
                   (select c.display_value from foundation.user_contacts c
                    where c.user_id = u.id and c.kind = 'MOBILE' and c.verified_at is not null limit 1) as mobile
            from foundation.users u where u.id = ?
            """, userId);
        return ApiResponse.ok(rows.isEmpty() ? Map.of("id", userId) : rows.getFirst());
    }

    @PostMapping("/citizen/complaints/drafts")
    public ResponseEntity<ApiResponse<DraftService.DraftView>> createDraft(@Valid @RequestBody DraftCreateReq req) {
        UUID userId = access.currentUserId();
        var view = drafts.create(userId, "CITIZEN", req.municipalityId(), req.wardId(), req.categoryId(),
                req.title(), req.description(), req.locationText(),
                req.language() == null ? AppLanguage.EN : req.language(), false, "MINOR", null);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(view));
    }

    @GetMapping("/citizen/complaints/drafts/{draftId}")
    public ApiResponse<DraftService.DraftView> getDraft(@PathVariable UUID draftId) {
        return ApiResponse.ok(drafts.getOwned(draftId, access.currentUserId()));
    }

    @PatchMapping("/citizen/complaints/drafts/{draftId}")
    public ApiResponse<DraftService.DraftView> editDraft(
            @PathVariable UUID draftId, @Valid @RequestBody DraftEditReq req) {
        return ApiResponse.ok(drafts.edit(draftId, access.currentUserId(), req.version(),
                req.wardId(), req.categoryId(), req.title(), req.description(), req.locationText(), null));
    }

    @PostMapping("/citizen/complaints/drafts/{draftId}/confirm")
    public ResponseEntity<ApiResponse<GrievanceService.GrievanceSummary>> confirmDraft(
            @PathVariable UUID draftId,
            @Valid @RequestBody DraftConfirmReq req,
            @RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey) {
        UUID userId = access.currentUserId();
        drafts.confirm(draftId, userId, req.version());
        var summary = drafts.submitConfirmed(draftId, userId, "CITIZEN", idempotencyKey);
        queues.enqueue(summary.id());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(summary));
    }

    @GetMapping("/citizen/complaints")
    public ApiResponse<List<HybridSearchService.SearchHit>> listMyComplaints(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String status) {
        UUID userId = access.currentUserId();
        var filter = new HybridSearchService.SearchFilter(
                null, null, null, null, null, status, null, null, page, size);
        return ApiResponse.ok(search.searchGrievances(userId, false, filter));
    }

    @PatchMapping("/citizen/complaints/{grievanceId}")
    public ApiResponse<Map<String, String>> editSubmittedComplaint(
            @PathVariable UUID grievanceId, @Valid @RequestBody GrievanceEditReq req) {
        UUID userId = access.currentUserId();
        drafts.editSubmittedGrievance(grievanceId, userId, req.title(), req.description());
        queues.requeueToBack(grievanceId, userId, "CITIZEN_EDITED");
        return ApiResponse.ok(Map.of("status", "UPDATED"));
    }

    @GetMapping("/citizen/complaints/{grievanceId}/history")
    public ApiResponse<Map<String, Object>> complaintHistory(@PathVariable UUID grievanceId) {
        UUID userId = access.currentUserId();
        return ApiResponse.ok(Map.of(
                "actions", grievances.historyActions(grievanceId, userId),
                "notes", officerComplaints.citizenVisibleNotes(grievanceId, userId)));
    }

    @PostMapping(value = "/citizen/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<DocumentService.DocumentMeta>> uploadDocument(
            @RequestParam UUID resourceId,
            @RequestParam(defaultValue = "GRIEVANCE_ATTACHMENT") String documentType,
            @RequestPart("file") MultipartFile file) throws Exception {
        if (!flags.isDocumentUploadEnabled()) {
            throw new com.janaseva.common.BusinessException(HttpStatus.SERVICE_UNAVAILABLE,
                    "DOCUMENT_UPLOAD_DISABLED", "Document attachments are temporarily unavailable.");
        }
        UUID userId = access.currentUserId();
        grievances.getOwned(resourceId, userId);
        byte[] bytes = file.getBytes();
        var meta = documents.upload(userId, "CITIZEN", resourceId, documentType,
                file.getOriginalFilename(), file.getContentType(), bytes, clamAv.scan(bytes));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(meta));
    }

    @GetMapping("/citizen/documents/{documentId}")
    public ResponseEntity<byte[]> downloadOwnDocument(@PathVariable UUID documentId) {
        byte[] bytes = documents.download(documentId, access.currentUserId(), false);
        String filename = documents.safeDownloadFilename(documentId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(bytes);
    }

    @GetMapping("/citizen/notifications")
    public ApiResponse<List<NotificationService.NotificationView>> listNotifications() {
        return ApiResponse.ok(notifications.listForRecipient(access.currentUserId()));
    }

    @PostMapping("/guest/grievances/track")
    public ApiResponse<TrackingService.TrackingView> trackGuest(@Valid @RequestBody GuestTrackReq req) {
        return ApiResponse.ok(tracking.trackForGuest(req.publicRef(), req.guestToken()));
    }
}
