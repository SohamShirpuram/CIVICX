# JANA SEVA 3.0 / GURU V3 — Final Deployment Report

- **Git Commit Hash (pushed to `guru`)**: `232eb63970a6c550532fb8616a98e12f1dce52a2` (`232eb63`)
- **GitHub Branch / Remote**: `feature/authentication-layer` on `guru` (`https://github.com/SohamShirpuram/Guru.git`)
- **Backend URL**: `https://guru-qyaw.onrender.com`
- **Frontend URL**: `https://nanded-muncipal-corp.netlify.app`
- **Backend Deployment Status**: **BLOCKED** (Render CLI not installed; Chrome DevTools remote debugging connection timed out waiting for approval)
- **Frontend Deployment Status**: **BLOCKED** (Netlify CLI not installed; pending Render backend deployment)

## Pre-Deployment Verification Summary (Observed Locally)
- **Maven Clean Verify (`.\mvnw.cmd -B -ntp clean verify`)**: **130/130 passed** (`38/38` Surefire unit + `92/92` Failsafe PG17/Redis7 Testcontainers integration, `0` failures, `0` errors, `0` skipped).
- **PostgreSQL 18.7 Compatibility**: Verified in isolated Docker (`pgvector/pgvector:pg18`, `PostgreSQL 18.7`, `pgvector=1.0.0`, `flyway_count=19` for `V1`–`V19`).
- **Docker 512 MiB Memory Verification (`jana-final-check:latest`, `--memory=512m --memory-swap=512m`)**:
  - Startup memory: `311.1 MiB / 512 MiB` (`60.76%`)
  - Post-traffic memory (CSRF, capabilities, citizen register, citizen login, `/api/v1/auth/me`): `370.5 MiB / 512 MiB` (`72.36%`)
- **Frontend Build (`npm run build`)**: Passed (`646ms`).
- **Secret Scan (`gitleaks`)**: `0` leaks in `backend/src`, `frontend/src`, and staged commit `232eb63`.

## Required Cloud Configuration (Pending Manual or Unblocked Browser Execution)
- **Render (`srv-dcqe41ajnfac73f7lsi0`)**:
  - Ensure `SPRING_PROFILES_ACTIVE=prod`, `DOCUMENT_UPLOAD_ENABLED=false`, `CLAMAV_ENABLED=false`, `GURU_AI_ENABLED=false`, `SEARCH_VECTOR_ENABLED=false`.
  - Remove obsolete `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_GOOGLE_ENABLED`, `AUTH_EMAIL_OTP_ENABLED`, `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER_EMAIL`.
  - Deploy `feature/authentication-layer` (`232eb63`) and verify `https://guru-qyaw.onrender.com/actuator/health` returns `{"status":"UP"}`.
- **Netlify (`nanded-muncipal-corp`)**:
  - Ensure `VITE_API_BASE_URL=` (empty), `VITE_DEV_MOCK_MODE=false`, `VITE_PUBLIC_APP_URL=https://nanded-muncipal-corp.netlify.app`.
  - Deploy `feature/authentication-layer` (`232eb63`).
