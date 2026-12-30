# JANA SEVA 3.0 / GURU V3 — Final Feature Status

| Feature | Classification | Verification Evidence |
|---|---|---|
| Citizen Email + Password Registration & Immediate Login | **COMPLETE** *(local/PG18)* | `WorkflowControllersIT`, `FullAuthAndBusinessSecurityIT`, isolated PG 18.7 + 512 MiB Docker check |
| Citizen OTP & Google OAuth Removal | **COMPLETE** | `WorkflowControllersIT` (`/capabilities` returns `false`, removed endpoints return `401`), `npm run build` |
| Guest Complaint Submission & Tracking | **COMPLETE** *(local)* | `WorkflowControllersIT`, `Module2To5IntakeAndDraftIT` |
| RS256 JWT, Refresh Rotation, Session Revocation & RBAC/ABAC | **COMPLETE** *(local)* | `SessionIT` (12/12), `AuthorizationIT` (13/13), `HumanKeysTest` (6/6) |
| Officer & Admin Auth + Mandatory TOTP MFA | **COMPLETE** *(local)* | `FullAuthAndBusinessSecurityIT` (2/2), `DefenceInDepthSecurityIT` (5/5) |
| Complaint Lifecycle, Area Queues & Concurrency | **COMPLETE** *(local)* | `Module6To8` (1/1), `Module9To12` (1/1), `PhaseQConcurrency50IT` (10/25/50 ops, 0 errors) |
| Document Attachments (`DOCUMENT_UPLOAD_ENABLED=false`) | **DISABLED BY DESIGN** *(512 MiB RAM / no ClamAV)* | `WorkflowControllersIT` (`503 DOCUMENT_UPLOAD_DISABLED`), `DocumentSecurityTest` (4/4), `RegisterPage.jsx` notice |
| Existing Document AuthZ, Quarantine & Supabase Client | **COMPLETE** *(code & unit/IT)* / **BLOCKED** *(live bucket smoke)* | `DocumentSecurityTest`, `Module13To15ApplicationsDocumentsIT`, `ClamAvClientTest` |
| Conventional Search (`tsvector` + `pg_trgm`) & `pgvector` HNSW | **COMPLETE** *(local)* | `ConventionalSearchAndGatewayIT` (2/2), PG 18.7 `pgvector=1.0.0` |
| GURU V3 AI Gateway & `ROLE_GURU_SERVICE` Auth | **COMPLETE** *(gateway readiness)* | `GuruGatewayService.java`, `MachineAuthService.java`, `Module16To18AiNotifyAnalyticsIT` |
| Actual GURU V3 AI Model & Semantic Search | **AI-DEFERRED** | `GURU_AI_ENABLED=false`, `SEARCH_VECTOR_ENABLED=false` |
| Live Render / Netlify Deployment & Public E2E | **BLOCKED** | Chrome DevTools remote debugging timed out (`render`/`netlify` CLIs not installed) |
