# JANA SEVA 3.0 / GURU V3 — Project Architecture & Inspection Report

**Workspace**: `C:\Projects\GURU`  
**Git Branch**: `feature/authentication-layer` (latest commit `802b0be`, remote `guru`)  
**Inspection Rule**: Every finding below is verified directly against source files in `backend/`, `frontend/`, `docs/`, and the root directory. No unimplemented AI/OCR components are assumed to exist.

---

## 1. Workspace Directory Inventory

| Directory / File | Status | Actual Contents |
|---|---|---|
| `backend/` | **Active, Live** | Java 21, Spring Boot **4.2.1** (Maven), Flyway `V1`–`V20`, PostgreSQL (`pgvector` HNSW in `V18`), Redis, Supabase Storage client, ClamAV client, RS256 JWT + Argon2id + TOTP MFA + RBAC/ABAC, **117** main Java files, **28** test files. Live at `https://guru-qyaw.onrender.com`. |
| `frontend/` | **Active, Live** | React **19.3.1**, Vite **8.4.4**, Tailwind/CSS, Leaflet & MapLibre GL, Recharts, TanStack Table, custom `fetch` HTTP client (`src/api/request.js`), citizen portal (`src/components/*`), officer portal (`src/features/officer/*`). Live at `https://nanded-muncipal-corp.netlify.app`. |
| `ai-service/` | **MISSING** | No Python FastAPI AI service, no GURU V1.1 model weights/checkpoints (`.pt`, `.safetensors`, `.onnx`, `.gguf`), no tokenizer, no training scripts/datasets, and no OCR engine (`PaddleOCR`, `Tesseract`, `EasyOCR`) exist anywhere in `C:\Projects\GURU`. |
| `database/` | **Inside `backend/`** | Flyway migrations `V1`–`V20` live in `backend/src/main/resources/db/migration/`. PostGIS is **not** installed or used; geographical fields currently use text/ward references and `pgvector` (`vector(384)`) for embeddings. |
| `docs/` | **Active** | Architecture, verification, deployment, and AI handover documentation. |
| `infra/` | **Active** | `production-smoke.py` and deployment/smoke tooling. |
| `Jana-seva-clean (4)/` & `Jana-seva-clean (4).zip` (738 MB) | **Untracked Archive Clutter** | Extracted duplicate/prototype archive containing old `com.janaseva.backend.*` Java files, nested copies (`GURU - Copy (3)`, `Jana-Seva-New (3)`), logs, and `.zip` backups. Contains **no** Python AI service or model weights. |

---

## 2. Actual Technology Stack vs. Master Prompt Baseline

| Layer | Actual Verified Stack | Notes / Discrepancies |
|---|---|---|
| **Backend** | Java 21, Spring Boot **4.2.1**, Spring Security, Spring Data JPA + JDBC, Flyway, BouncyCastle `1.85` | Prompt references Spring Boot `3.3.4`; active `backend/pom.xml` is `4.2.1` (preserve `4.2.1`). |
| **Database** | PostgreSQL **18.7** (Render `backend_database_dv6f`), schema `foundation`, `pgvector` (`V18`), `pg_trgm` | Prompt mentions `jana_seva_02` and PostGIS; active Render DB is `backend_database_dv6f` (configured via `JANA_DATABASE`) and PostGIS is not configured. |
| **Cache / Rate Limiting** | Upstash Redis (TLS) | `DistributedRateLimiter`, `HumanSessions`, `RefreshLimit`. |
| **Frontend** | React 19.3.1, Vite 8.4.4, `fetch`-based `src/api/request.js` | Uses `VITE_API_BASE_URL` (empty in prod for Netlify `/api/v1/*` proxy), CSRF (`X-CSRF-TOKEN`), Bearer JWT, and HttpOnly refresh cookie. |
| **Storage** | Supabase Storage (`SupabaseDocumentStorage.java`, bucket `GURU`) | Currently gated by `DOCUMENT_UPLOAD_ENABLED=false` and `CLAMAV_ENABLED=false` on Render Free 512 MiB. |
| **AI & OCR** | **Backend Gateway Only** (`GuruGatewayService.java`, `DocumentVerificationService.java`) | `GURU_AI_ENABLED=false`, `SEARCH_VECTOR_ENABLED=false`. No external FastAPI/GURU/OCR server exists in workspace. |

---

## 3. Existing Backend REST Controllers (`backend/src/main/java/com/janaseva/`)

- **Authentication & Sessions (`AuthController.java` — `/api/v1/auth`)**:
  `GET /capabilities`, `GET /csrf`, `POST /citizen/register`, `POST /citizen/login`, `POST /password/change`, `POST /guest/session`, `POST /privileged/login`, `POST /officer/provision`, `POST /officer/activate`, `POST /mfa/totp/confirm-initial`, `POST /refresh`, `GET /me`, `GET /sessions`, `GET /login-history`, `DELETE /sessions/{id}`, `POST /logout`, `POST /logout-all`, `POST /mfa/totp/enroll`, `POST /mfa/totp/confirm`, `POST /mfa/recovery/regenerate`, `POST /machine/token`.
- **Public Reference Catalog (`ReferenceCatalogController.java` — `/api/v1/reference`)**:
  `GET /municipalities`, `GET /wards`, `GET /categories`, `GET /departments`.
- **Business & Tracking (`BusinessApiController.java` — `/api/v1`)**:
  `GET /categories`, `POST /grievances`, `GET /grievances/{id}`, `GET /grievances/{id}/queue-position`, `GET /tracking/citizen/{publicRef}`, `POST /applications`, `GET /analytics/municipality/{municipalityId}`.
- **Citizen Workflows (`CitizenWorkflowController.java` — `/api/v1`)**:
  `GET /citizen/profile`, `POST /citizen/complaints/drafts`, `GET /citizen/complaints/drafts/{draftId}`, `PATCH /citizen/complaints/drafts/{draftId}`, `POST /citizen/complaints/drafts/{draftId}/confirm`, `GET /citizen/complaints`, `PATCH /citizen/complaints/{grievanceId}`, `GET /citizen/complaints/{grievanceId}/history`, `POST /citizen/documents`, `GET /citizen/documents/{documentId}`, `GET /citizen/notifications`, `POST /guest/grievances/track`.
- **Officer Workflows (`OfficerWorkflowController.java` — `/api/v1/officer`)**:
  `GET /complaints`, `POST /complaints/{grievanceId}/assign`, `POST /complaints/{grievanceId}/transition`, `POST /complaints/{grievanceId}/notes`, `GET /documents/{documentId}`.
- **Search, Admin & OpenAPI**:
  `SearchController.java` (`GET /api/v1/search/grievances`), `AdminOpsController.java` (`GET /api/v1/admin/security/audit-chain/verify`, `GET /api/v1/admin/security/detections`), `OpenApiContractController.java` (`GET /api/v1/openapi.json`).

---

## 4. Integration & Feature Gaps Identified

1. **Missing `ai-service/` & GURU/OCR Models**:
   `GuruGatewayService.java` supports `LIVE` HTTP calls to `GURU_AI_BASE_URL` with `GURU_AI_API_TOKEN`, circuit breaker, and `ai_assessments` persistence, and `DocumentVerificationService.java` persists `ocr_extracted_json` + human review decisions, **but no Python `ai-service/`, GURU V1.1 checkpoint, training dataset, or OCR engine exists in the repository**.
2. **Officer Frontend vs. Backend Endpoint Parity**:
   `frontend/src/features/officer/services/officerApi.js` imports several functions from `frontend/src/api/staffApi.js` (e.g., incidents, work orders, policy evaluation, RAG recommendations, SLA alerts, resolution with evidence) where some backend endpoints exist (`OfficerWorkflowController`, `ApplicationService`, `SlaService`, `DuplicateDetectionService`) while others (e.g., incident groups, work orders, dynamic policy admin, repair video/GPS evidence, dependency-aware interlinked tasks) are either partial or not yet exposed as REST endpoints.
3. **Pipeline B (Municipal Document Applications)**:
   `ApplicationService.java`, `DocumentVerificationService.java`, and `V13__applications_and_documents.sql` exist in the backend, and `POST /api/v1/applications` exists, but citizen application listing/tracking/document-upload UI and officer verification endpoints are incomplete (and `DOCUMENT_UPLOAD_ENABLED=false` in prod).
4. **Seven Extensions Status**:
   - **Ext 1 (Dynamic Municipal Policy Intelligence)**: Partial (policies exist in `DynamicPolicyFields.jsx` / `policyForm.js` frontend; backend admin versioned policy CRUD + OCR/RAG indexing missing).
   - **Ext 2 (Malicious Input & AI Security Intelligence)**: Partial (`MockAiGuard.java`, `GuruGatewayService` credential check, `SecurityMonitorService.java`, `DistributedRateLimiter.java`, `ClamAvClient.java`; dedicated prompt-injection/AI-output schema validator and security dashboard UI incomplete).
   - **Ext 3 (Interlinked Complaint Intelligence & Dependency-Aware Routing)**: Partial (frontend `DepartmentDependenciesCard.jsx` & `dependencyUtils.js` exist; backend linked complaint/task tables & dependency-aware routing endpoints missing).
   - **Ext 4 (Live Repair Video, GPS & Citizen Resolution Verification)**: Truncated in prompt at item 9; backend repair-evidence GPS/video metadata & citizen verification confirmation flow not yet implemented.
   - **Ext 5–7**: Not included in the received prompt text (truncated after Extension 4 item 9).
