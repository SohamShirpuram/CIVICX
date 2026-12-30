# JANA SEVA 3.0 / GURU V3 — Final Feature Status

| Feature | Classification | Verification Evidence |
|---|---|---|
| Citizen Email + Password Registration & Immediate Login | **COMPLETE** | Live Netlify->Render smoke test (`ACTIVE` + login + `/me` + `/profile`) + `WorkflowControllersIT` + PG 18.7 Docker |
| Citizen OTP & Google OAuth Removal | **COMPLETE** | Live `/capabilities` returns `false`; `/otp/request` & `/oauth/google/url` return `401`; `npm run build` |
| Guest Access & Complaint Submission | **COMPLETE** | Live `POST /api/v1/auth/guest/session` (`201`, `guestId` + `guestToken`), invalid track `403` + `WorkflowControllersIT` + `Module2To5IntakeAndDraftIT` |
| Municipal Master Data & Reference Catalog (`/api/v1/reference/*`) | **COMPLETE** *(synthetic demo data)* | Flyway `V20__nanded_municipal_master_data.sql` (`1` municipality `NWMC`, `10` departments, `10` demo wards, `16` categories); live `GET /api/v1/reference/*` (`200 OK`) |
| RS256 JWT, Refresh Rotation, Session Revocation & RBAC/ABAC | **COMPLETE** | Live `logout` revokes `/me` (`401`) + `SessionIT` (12/12) + `AuthorizationIT` (13/13) |
| Officer & Admin Auth + Mandatory TOTP MFA | **COMPLETE** *(local)* | `FullAuthAndBusinessSecurityIT` (2/2), `DefenceInDepthSecurityIT` (5/5) *(live privileged login requires real staff credentials/TOTP)* |
| Complaint Lifecycle, Area Queues & Concurrency | **COMPLETE** | Live Netlify->Render E2E (`JS-2026-54663501` pos `1` -> `JS-2026-16442966` -> `PATCH` -> pos `2`, history `2`) + `WorkflowControllersIT` (5/5) + `PhaseQConcurrency50IT` (0 errors) |
| Document Attachments (`DOCUMENT_UPLOAD_ENABLED=false`) | **DISABLED BY DESIGN** *(512 MiB RAM / no ClamAV)* | Live `/capabilities` `documentUpload=false`; `WorkflowControllersIT` (`503 DOCUMENT_UPLOAD_DISABLED`); `DocumentSecurityTest` (4/4) |
| Existing Document AuthZ, Quarantine & Supabase Client | **COMPLETE** *(code & unit/IT)* / **BLOCKED** *(live bucket smoke)* | `DocumentSecurityTest`, `Module13To15ApplicationsDocumentsIT`, `ClamAvClientTest` |
| Conventional Search (`tsvector` + `pg_trgm`) & `pgvector` HNSW | **COMPLETE** | Live `/api/v1/search/grievances` (`success=True`) + `ConventionalSearchAndGatewayIT` (2/2) + PG 18.7 `pgvector=1.0.0` |
| GURU V3 AI Gateway & `ROLE_GURU_SERVICE` Auth | **COMPLETE** *(gateway readiness)* | `GuruGatewayService.java`, `MachineAuthService.java`, `Module16To18AiNotifyAnalyticsIT` |
| Actual GURU V3 AI Model & Semantic Search | **AI-DEFERRED** | `GURU_AI_ENABLED=false`, `SEARCH_VECTOR_ENABLED=false` |
