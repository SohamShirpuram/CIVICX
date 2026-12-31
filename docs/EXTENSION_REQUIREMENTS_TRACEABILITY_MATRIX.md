# Extension Requirements Traceability Matrix

| Ext | Requirement | Implementation | Test Verification | Status |
|---|---|---|---|---|
| 01 | Policy lifecycle (`DRAFT -> VALIDATED -> APPROVED -> ACTIVE -> SUPERSEDED`) | `PolicyLifecycleService.java` | `SevenExtensionsIT` | **COMPLETE — LOCAL VERIFIED** |
| 01 | Redis cache invalidation & public active policy API | `PolicyLifecycleService`, `GET /api/v1/reference/policy/active` | `SevenExtensionsIT` | **COMPLETE — LOCAL VERIFIED** |
| 02 | Prompt injection sanitization & security event logging | `AdversarialInputGuard.java`, `SecurityMonitorService.java` | `SevenExtensionsIT` | **COMPLETE — LOCAL VERIFIED** |
| 02 | Auth preservation (Argon2id, RS256, MFA, CSRF, no OTP/OAuth) | `Gateway.java`, `HumanSessions.java`, `MfaService.java` | `SessionIT`, `IdentityIT`, `MultiPortalSecurityIT` | **COMPLETE — LOCAL VERIFIED** |
| 03 | Work order DAG with circular dependency rejection | `IncidentDependencyService.addDependency` | `SevenExtensionsIT` | **COMPLETE — LOCAL VERIFIED** |
| 03 | Mandatory transfer reason & hand-off loop escalation | `IncidentDependencyService.requestTransfer` | `SevenExtensionsIT` | **COMPLETE — LOCAL VERIFIED** |
| 04 | One-time capture session nonce + GPS/SHA-256 metadata + upload gate | `EvidenceVerificationService.java` (`DOCUMENT_UPLOAD_ENABLED=false`) | `SevenExtensionsIT` | **DISABLED BY DESIGN** (uploads) / **COMPLETE — LOCAL VERIFIED** (metadata & verdict) |
| 04 | Citizen dissatisfaction dispute reopening original grievance | `EvidenceVerificationService.submitCitizenVerdict` | `SevenExtensionsIT` | **COMPLETE — LOCAL VERIFIED** |
| 05 | IndexedDB offline drafts + idempotent backend submission | `offlineQueue.js`, `POST /api/v1/citizen/grievances/idempotent` | `SevenExtensionsIT` | **COMPLETE — LOCAL VERIFIED** |
| 06 | Recurring hotspot clustering & deterministic explanation | `HotspotDetectionService.java`, `GET /api/v1/officer/hotspots` | `SevenExtensionsIT` | **COMPLETE — LOCAL VERIFIED** |
| 07 | Scheduled + startup catch-up SLA escalation & non-destructive ack | `SlaEscalationService.java`, `@EnableScheduling` | `SevenExtensionsIT` | **COMPLETE — LOCAL VERIFIED** |
