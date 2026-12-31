package com.janaseva.api;

import com.janaseva.auth.rbac.Access;
import com.janaseva.common.ApiResponse;
import com.janaseva.document.DocumentService;
import com.janaseva.grievance.OfficerComplaintService;
import com.janaseva.workflow.ComplaintWorkflowService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/officer")
@ConditionalOnProperty(name = "jana.features.business-api-enabled", havingValue = "true")
public class OfficerWorkflowController {
    private final Access access;
    private final OfficerComplaintService officerComplaints;
    private final ComplaintWorkflowService workflow;
    private final DocumentService documents;

    public OfficerWorkflowController(
            Access access,
            OfficerComplaintService officerComplaints,
            ComplaintWorkflowService workflow,
            DocumentService documents) {
        this.access = access;
        this.officerComplaints = officerComplaints;
        this.workflow = workflow;
        this.documents = documents;
    }

    public record AssignReq(@NotNull UUID assignmentId) {}
    public record TransitionReq(@NotBlank String targetState, @NotBlank String reason) {}
    public record NoteReq(@NotNull UUID assignmentId, @NotBlank String visibility, @NotBlank String content) {}

    @GetMapping("/complaints")
    @PreAuthorize("@access.directory()")
    public ApiResponse<List<UUID>> listScoped(@RequestParam UUID assignmentId) {
        return ApiResponse.ok(officerComplaints.listScoped(access.currentUserId(), assignmentId));
    }

    @PostMapping("/complaints/{grievanceId}/assign")
    @PreAuthorize("@access.directory()")
    public ApiResponse<Map<String, String>> assign(
            @PathVariable UUID grievanceId, @Valid @RequestBody AssignReq req) {
        officerComplaints.acceptAndAssign(grievanceId, access.currentUserId(), req.assignmentId());
        return ApiResponse.ok(Map.of("status", "ASSIGNED"));
    }

    @PostMapping("/complaints/{grievanceId}/transition")
    @PreAuthorize("@access.directory()")
    public ApiResponse<Map<String, String>> transition(
            @PathVariable UUID grievanceId, @Valid @RequestBody TransitionReq req) {
        workflow.transition(grievanceId, access.currentUserId(), "OFFICER", req.targetState(), req.reason());
        return ApiResponse.ok(Map.of("status", req.targetState()));
    }

    @PostMapping("/complaints/{grievanceId}/notes")
    @PreAuthorize("@access.directory()")
    public ApiResponse<Map<String, String>> addNote(
            @PathVariable UUID grievanceId, @Valid @RequestBody NoteReq req) {
        officerComplaints.addNote(grievanceId, access.currentUserId(), req.assignmentId(),
                req.visibility(), req.content());
        return ApiResponse.ok(Map.of("status", "NOTE_ADDED"));
    }

    @GetMapping("/documents/{documentId}")
    @PreAuthorize("@access.directory()")
    public ResponseEntity<byte[]> downloadForOfficer(@PathVariable UUID documentId) {
        UUID officerId = access.currentUserId();
        officerComplaints.assertDocumentInOfficerScope(documentId, officerId);
        byte[] bytes = documents.download(documentId, officerId, true);
        String filename = documents.safeDownloadFilename(documentId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(bytes);
    }
}
