# CIVICX — JANA SEVA 3.0 / GURU V3 Municipal Grievance & Civic Portal

CIVICX (Nanded SevaSetu / JANA SEVA 3.0) is a full-stack municipal grievance, civic workflow, and multi-portal governance platform built for Nanded-Waghala Municipal Corporation (NWMC).

## Architecture

- **Frontend (`frontend/` & `CIVICX/01_Source_Code/Frontend/`)**: React 19 + Vite 8 SPA with Leaflet/MapLibre GIS, Recharts analytics, offline-first IndexedDB draft queue, trilingual support (English, Hindi, Marathi), and role-isolated portals (Citizen, Officer, Admin, Collector).
- **Backend (`backend/` & `CIVICX/01_Source_Code/Backend/`)**: Java 21 + Spring Boot 4.2.1 + PostgreSQL 17 (`pgvector`) + Flyway (`V1`–`V24`) + Redis 7, enforcing fail-closed security, CSRF protection, HttpOnly refresh cookies, mandatory staff TOTP MFA, and 7 HackFusion extensions.
- **Same-Origin API Proxy (`frontend/netlify.toml` & `netlify.toml`)**: Forwards `/api/v1/*` to `https://guru-qyaw.onrender.com/api/v1/:splat` (`status = 200`, `force = true`) before the SPA fallback (`/* -> /index.html`), with `VITE_API_BASE_URL=` and `VITE_DEV_MOCK_MODE=false`.
- **AI Gateway**: Integrates Hugging Face Space (`https://vidhit10-guru-jana-seva-api.hf.space`, `/predict`) via `POST /api/v1/ai/classify` and `/api/v1/ai/dispatch`. Unsupported capabilities (`CHAT`, `PROCESS_AUDIO`, `GENERATE_EMBEDDING`) and unverified uploads (`DOCUMENT_UPLOAD_ENABLED=false`, `CLAMAV_ENABLED=false`) remain disabled by design.

## Live Demo & Endpoints

- **Frontend (Netlify)**: https://nanded-muncipal-corp.netlify.app
- **Backend (Render)**: https://guru-qyaw.onrender.com
- **AI Space (Hugging Face)**: https://vidhit10-guru-jana-seva-api.hf.space

## Verified Features

- **Flyway Schema (`V1`–`V24`)**: Verified via `backend/mvnw verify` (`97` integration tests passed) and live `/api/v1/reference/policy/active` (`V1-DEFAULT`).
- **Authentication & RBAC**: Citizen email/password registration & login (`/api/v1/auth/citizen/register`, `/login`), staff privileged login & TOTP MFA (`/api/v1/auth/privileged/login`), and `401` enforcement on protected officer/admin/collector routes.
- **All Seven HackFusion Extensions**:
  1. Live Policy Lifecycle (`/api/v1/reference/policy/active`, `/api/v1/admin/policies/*`)
  2. Adversarial Input Guard (`/api/v1/citizen/grievances/idempotent`)
  3. Department Work Orders, DAG Dependencies & Hand-offs (`/api/v1/officer/work-orders/*`)
  4. Evidence Capture Sessions & Citizen Satisfaction Verdict (`/api/v1/officer/evidence/*`, `/api/v1/citizen/grievances/*/verdict`)
  5. Offline Drafts & Idempotent Submission (`/api/v1/citizen/complaints/drafts*`)
  6. Recurring Hotspot Detection (`/api/v1/officer/hotspots`)
  7. SLA Monitoring & Escalation (`/api/v1/officer/sla/escalations*`, `/api/v1/admin/sla/run-catchup`)
- **Frontend Verification**: `npm ci`, `npm run build`, and all `11` frontend test suites (`*.test.mjs`) pass.

## Known Limitations

- **GURU AI Live Inference**: `GURU_AI_ENABLED` is `false` on Render (`503 GURU_AI_DISABLED` on `/api/v1/ai/classify`), and anonymous HF Space `/predict` calls are blocked by ZeroGPU quota without `HF_TOKEN`.
- **Render Free-Tier Availability**: `https://guru-qyaw.onrender.com` may return `502 Bad Gateway` when spun down or restarting on the 512 MiB free tier.
- **Disabled by Design**: `CHAT`, `PROCESS_AUDIO`, `GENERATE_EMBEDDING`, semantic vector search (`SEARCH_VECTOR_ENABLED=false`), and document/video binary uploads (`DOCUMENT_UPLOAD_ENABLED=false`) remain disabled until their dependencies are available.

## Local Installation & Evaluation Instructions

### 1. Backend Verification (Java 21 + Docker)
```powershell
cd backend
.\mvnw.cmd verify
```
Requires Docker Desktop running (Testcontainers provisions isolated PostgreSQL/pgvector and Redis containers).

### 2. Frontend Build & Tests (Node 20+)
```powershell
cd frontend
npm ci
npm run build
Get-ChildItem -Recurse -Filter "*.test.mjs" src | ForEach-Object { node --test $_.FullName }
```

### 3. Local Dev Server with Live Backend Proxy
```powershell
cd frontend
$env:DEV_BACKEND_ORIGIN = "https://guru-qyaw.onrender.com"
npm run dev
```

## Submission Package Structure (`CIVICX/`)

```text
CIVICX/
├── 01_Source_Code/
│   ├── Frontend/          (Integrated React 19 + Vite source, netlify.toml — no node_modules/dist)
│   ├── Backend/           (Java 21 + Spring Boot 4.2.1 source — no target/.local)
│   ├── Database/          (Flyway migrations V1 through V24)
│   └── Other_Files/       (compose.yaml, netlify.toml, .env.example, local.ps1, ocr-service/)
├── 02_Documentation/      (Project_Overview.pdf, Architecture_Diagram.png, Reports/)
├── 03_Demo/               (Screenshots/)
├── 04_Test_Cases/         (Test_Cases.pdf, Backend_Tests/, Sample_Test_Data/)
├── 05_Presentation/       (Project_Presentation.pptx)
└── 06_Setup_Instructions/ (Installation_Guide.md, Requirements.txt, Environment_Configuration.md)
```
