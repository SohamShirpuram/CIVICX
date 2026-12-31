# JANA SEVA Final Production Readiness Report

**Repository**: `https://github.com/SohamShirpuram/Guru.git` (`guru` / `feature/authentication-layer`)  
**Workspace**: `C:\Projects\GURU`  
**Live Backend URL**: `https://guru-qyaw.onrender.com`  
**Live Frontend URL**: `https://nanded-muncipal-corp.netlify.app`

---

## A. Project Architecture
- **Frontend (`frontend/`)**: React 19.3.1, Vite 8.4.4, Leaflet, MapLibre GL, Recharts, TanStack Table, custom `fetch` client (`src/api/request.js`) with CSRF (`X-CSRF-TOKEN`), RS256 Bearer JWT, and HttpOnly refresh cookies.
- **Backend (`backend/`)**: Java 21, Spring Boot 4.2.1 (Maven), Spring Security, PostgreSQL 18.7 (`pgvector`, `pg_trgm`), Flyway `V1`–`V21`, Upstash Redis, Supabase Storage client, ClamAV client, `GuruGradioClient`, `OcrGatewayClient`, and `DocumentIntelligenceService`.
- **Independent OCR Microservice (`ocr-service/`)**: Python FastAPI (`uvicorn`), OpenCV (`opencv-python-headless`), PyMuPDF (`fitz`), Pillow, Pydantic v2, `pytesseract` + `RapidOCR` (with `tesseract-ocr-eng/hin/mar` in `ocr-service/Dockerfile`), and configurable schemas (`ocr-service/schemas/document_schemas.json`).
- **GURU AI Engine**: External Hugging Face Gradio Space `Vidhit10/guru-jana-seva-api` (`/gradio_api/call/predict` + SSE) invoked via `GuruGradioClient` (`POST /api/v1/ai/classify`).

## B. Frontend Audit
- Citizen portal (`HomePage.jsx`, `RegisterPage.jsx`, `LoginPage.jsx`, `ProfilePage.jsx`, `TrackPage.jsx`, `HistoryPage.jsx`, `Dashboard.jsx`) builds cleanly (`npm run build` in `1.42 s`, `VITE_DEV_MOCK_MODE="false"`).
- Citizen complaint submission supports live `NWMC` reference catalog loading, draft/confirm, queue positioning, complaint editing/repositioning, and live GURU AI classification (`"Analyse with GURU AI"` with loading, dynamic JSON display, error, and retry states).
- Document attachment controls remain safely gated by `capabilities.documentUpload` (`false` in prod).
- **Gap**: Officer portal `staffApi.js` still retains legacy helper functions (`/api/v1/officer/sla/alerts`, `/api/v1/officer/work-orders`, `/api/v1/admin/users`, `/api/v1/admin/policies/*`) targeting endpoints from the quarantined prototype backend that are not implemented in `com.janaseva.api.*`.

## C. Backend Audit
- **122** main Java files, **30** test files, **0** compiler errors.
- Authoritative REST controllers: `AuthController`, `ReferenceCatalogController`, `BusinessApiController`, `CitizenWorkflowController`, `OfficerWorkflowController`, `ApplicationWorkflowController`, `GuruAiController`, `SearchController`, `AdminOpsController`, `OpenApiContractController`.
- Human-in-the-loop enforced in `ApplicationService.decide`, `DocumentVerificationService.humanDecision`, and `SeverityService`.

## D. API Integration Matrix (Key Endpoints)

| Frontend Client | Backend Endpoint | Method | Auth | DB / Downstream | Status |
|---|---|---|---|---|---|
| `citizenApi.js` | `/api/v1/auth/citizen/register`, `/login`, `/logout` | `POST` | Public + CSRF / Bearer | `users`, `user_credentials`, `user_sessions` | **Verified** |
| `referenceDepartments.js` | `/api/v1/reference/municipalities`, `/wards`, `/categories`, `/departments` | `GET` | Public (rate-limited) | `municipalities`, `wards`, `complaint_categories`, `departments` | **Verified Live** |
| `citizenApi.js` | `/api/v1/citizen/complaints/drafts`, `/confirm`, `/grievances/{id}/queue-position` | `POST`/`GET`/`PATCH` | `ROLE_CITIZEN` | `grievance_drafts`, `grievances`, `complaint_queues` | **Verified Live** |
| `citizenApi.js` | `/api/v1/ai/classify` | `POST` | Authenticated + CSRF | `GuruGradioClient` -> HF Gradio SSE | **Verified (Mocked IT + Live HF Space)** |
| `citizenApi.js` | `/api/v1/applications/service-types`, `/applications`, `/applications/{id}/documents` | `GET`/`POST` | Public / `ROLE_CITIZEN` | `application_service_types`, `municipal_applications`, `documents`, `document_verifications` | **Verified (IT)** |
| `staffApi.js` | `/api/v1/officer/complaints/*`, `/api/v1/officer/applications/*` | `GET`/`POST` | Staff + MFA + `@access.directory()` | `grievances`, `municipal_applications`, `audit` | **Verified (IT)** |
| `staffApi.js` | `/api/v1/officer/sla/alerts`, `/work-orders`, `/admin/users`, `/admin/policies/*` | `GET`/`POST` | Staff/Admin | Not in `com.janaseva.api.*` | **Missing / Legacy** |

## E. Database Audit
- Flyway `V1`–`V21` validated and executed cleanly in Testcontainers (`pgvector/pgvector:pg17`).
- `V1`–`V20` applied and verified on live Render PostgreSQL 18.7 (`V21__ocr_document_intelligence.sql` ready to deploy).
- `V20` seeded 1 municipality (`NWMC`), 10 departments, 10 demo wards, and 16 complaint categories. `V21` adds OCR verification columns and seeds 5 `NWMC` `application_service_types`.

## F. GURU AI Audit
- Live `https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict` verified: public Gradio SSE queue, ~17s latency, returns `language`, `category`, `department`, `severity`, `sensitive`, `identity_hiding_required`, `human_review_required`, `citizen_confirmation_required`, `auto_close_allowed`.
- Anonymous ZeroGPU quota limit observed on repeated live calls (`"You have exceeded your ZeroGPU quota..."`); setting `HF_TOKEN` on the backend resolves this.

## G. OCR Audit
- `ocr-service/` (`pytest` **8/8 passed**) implements OpenCV quality checks (blur, resolution, lighting, glare/shadow, skew correction, cropped edges), PyMuPDF PDF extraction, ELA + portrait-region authenticity indicators (`authenticity_verified=false`), duplicate SHA-256/dHash detection, cross-document consistency, and 3 outcomes (`VALIDATED`, `RESUBMISSION_REQUIRED`, `MANUAL_VERIFICATION_REQUIRED`).
- Windows local environment uses `pymupdf-pdf` + OpenCV (no `tesseract`/`onnxruntime` binary on Python 3.15); `ocr-service/Dockerfile` (`jana-ocr-check:latest`, `python:3.11-slim`) bundles `tesseract-ocr` (`eng`, `hin`, `mar`) and `rapidocr-onnxruntime 1.4.4` and passed **8/8** `pytest` inside the Linux container.

## H. Security Audit
- **Gitleaks**: **0** leaks across `ocr-service/`, `backend/src`, and `frontend/src`.
- RS256 JWT, Argon2id, HttpOnly refresh cookies, CSRF (`X-CSRF-TOKEN`), strict CORS, SSRF validation (`OutboundUrlValidator`), rate limiting, and fail-closed `DOCUMENT_UPLOAD_DISABLED` / `AI_DECISION_PROHIBITED` enforced.

## I. Performance & Service Status

| Service | Health | Integration | Test Status |
|---|---|---|---|
| Spring Boot Backend (`backend/`) | **UP** (`https://guru-qyaw.onrender.com/actuator/health`) | PG 18.7, Redis, Supabase, HF Gradio, OCR Client | **PASSED** (Unit + **94/94** ITs) |
| React Frontend (`frontend/`) | **UP** (`https://nanded-muncipal-corp.netlify.app`) | Netlify `/api/v1/*` proxy | **PASSED** (`npm run build` 1.42 s) |
| Independent OCR (`ocr-service/`) | **UP** (`/ocr/health`) | FastAPI + OpenCV + PyMuPDF + Tesseract (`eng`/`hin`/`mar`) + RapidOCR | **PASSED** (**8/8** `pytest` locally & in `jana-ocr-check:latest` Docker) |
| HF GURU Space (`Vidhit10/guru-jana-seva-api`) | **PUBLIC** | Gradio REST + SSE | **PARTIAL** (1st live call passed; batch hit anonymous ZeroGPU quota without `HF_TOKEN`) |

## J. Browser Demonstration Status (Phase 15)
- **BLOCKED (Environment Limitation)**: Playwright is not installed in `frontend/`, and Chrome remote debugging (`DevToolsActivePort`) is not active on this host, so automated browser screenshots could not be captured. Live API E2E verification was executed directly via HTTPS against Netlify + Render (`18980f6`).

## K. Defects Discovered & Repaired

| ID | Component | Problem | Severity | Repair | Retest |
|---|---|---|---|---|---|
| D1 | `ocr-service/app/quality.py` | OpenCV 5.1 `HoughLinesP` returned 1D `(4,)` line arrays causing `TypeError` | High | Normalized with `np.asarray(line).reshape(-1)` | **8/8** `pytest` passed |
| D2 | `ocr-service/app/intelligence.py` | `opencv-python-headless` 5.1 lacked `cv2.CascadeClassifier`; white PDFs failed brightness threshold | High | Added contour/variance portrait fallback + digital PDF text-layer check | **8/8** `pytest` passed |
| D3 | `V21__ocr_document_intelligence.sql` | Used `'GEN_ADMIN'`/`'HEALTH'` instead of `V20` codes `'GENERAL_ADMIN'`/`'PUBLIC_HEALTH'` | High | Updated department codes to match `V20` | `DocumentIntelligenceIT` passed |
| D4 | `OcrGatewayClient` / `GuruGradioClient` | `OutboundUrlValidator` blocked `MockRestServiceServer` fake hostnames | Medium | Added test-only bypass flag set exclusively inside `setClientForTest` | **94/94** ITs passed |
| D5 | `.env.example` & `compose.yaml` | Contained obsolete Gmail/Google OAuth vars and lacked `ocr-service` | Medium | Updated `.env.example` and added `ocr-service` to `compose.yaml` | Verified |

## L. Remaining Limitations & Deployment Readiness Checklist
- [x] Frontend production build passes (`npm run build`)
- [x] Backend clean verify passes (all unit tests + **94/94** ITs)
- [x] OCR service `pytest` passes (**8/8**)
- [x] Gitleaks secret scan passes (**0** leaks)
- [ ] Configure `HF_TOKEN` on Render to avoid anonymous ZeroGPU quota limits
- [ ] Deploy `ocr-service/` externally (if enabling `DOCUMENT_UPLOAD_ENABLED=true`, `CLAMAV_ENABLED=true`, `OCR_ENABLED=true` beyond Render Free 512 MiB)
- [ ] Execute live browser screenshot walkthrough once Chrome remote debugging or Playwright browsers are available
- [ ] Execute live staff TOTP MFA smoke test with a provisioned officer/admin account

**Final Readiness Decision**: **CONDITIONAL GO** — Core citizen, grievance, queue, reference catalog, and security systems are production-ready; `V21` + `ocr-service` + `GuruGradioClient` are verified locally and ready to deploy to `guru/feature/authentication-layer` once `HF_TOKEN` (and optional external `ocr-service` + `clamd` if enabling uploads) are configured.
