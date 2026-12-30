# JANA SEVA 3.0 / GURU V3 — Final Deployment Report

- **Deployed Code Commit Hash (`guru feature/authentication-layer`)**: `567fd86b4d00633c654fef6fb18591a91deb596d` (`567fd86`)
- **Backend Deployment Status**: **LIVE** (`dep-dcqnsnui0phs73c7kss0`, Render `srv-dcqe41ajnfac73f7lsi0`, finished `2026-12-30T22:01:38Z`)
- **Frontend Deployment Status**: **LIVE** (`6b357f29d0176d21b1ffd1e5`, Netlify `nanded-muncipal-corp` / `0da3078a-238e-43e2-ad47-07c967936364`)
- **Backend URL**: `https://guru-qyaw.onrender.com`
- **Frontend URL**: `https://nanded-muncipal-corp.netlify.app`
- **PostgreSQL Migration Status**: Flyway `V1`–`V19` validated and applied cleanly on Render PostgreSQL 18.7 (and verified locally on `pgvector/pgvector:pg18`, `pgvector=1.0.0`, `flyway_count=19`).

## Render Environment Configuration Summary
- **Active Flags**: `SPRING_PROFILES_ACTIVE=prod`, `DOCUMENT_UPLOAD_ENABLED=false`, `CLAMAV_ENABLED=false`, `GURU_AI_ENABLED=false`, `SEARCH_VECTOR_ENABLED=false`.
- **Removed Obsolete Variables**: `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER_EMAIL` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_GOOGLE_ENABLED`, `AUTH_EMAIL_OTP_ENABLED` were not present).
- **Preserved**: PostgreSQL (`JANA_PG_*`, `JANA_DATABASE`, `JANA_DB_*`, `JANA_MIGRATION_*`), Upstash Redis TLS (`SPRING_DATA_REDIS_*`), Supabase (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_STORAGE_BUCKET=GURU`), JWT/MFA/Audit (`JANA_RSA_PRIVATE_KEY_BASE64`, `JANA_JWT_ISSUER`, `JANA_OTP_HMAC_SECRET`, `JANA_MFA_ENCRYPTION_KEY`, `JANA_AUDIT_HMAC_SECRET`), CORS/WebAuthn (`JANA_ORIGINS`, `APP_FRONTEND_URL`, `APP_BACKEND_URL`, `JANA_WEBAUTHN_*`).

## Live Public Verification Results (`https://nanded-muncipal-corp.netlify.app` & `https://guru-qyaw.onrender.com`)
- `GET /actuator/health` -> `{"status":"UP"}`
- `GET /` (Netlify) -> `HTTP 200`
- `GET /api/v1/auth/capabilities` -> `documentUpload=false, emailOtp=false, googleOAuth=false, smsOtp=false, whatsappOtp=false, webauthn=false`
- `GET /api/v1/auth/csrf` -> `HTTP 200` + `XSRF-TOKEN`
- Removed endpoints (`/api/v1/auth/oauth/google/url`, `/api/v1/auth/citizen/otp/request`) & unauthenticated `/api/v1/citizen/profile` -> `HTTP 401`
- Invalid email (`400`), weak password (`400`), duplicate email (`409`), wrong password (`401`) -> all rejected
- Synthetic citizen registration (`POST /api/v1/auth/citizen/register`) -> `ACTIVE` immediately; immediate login (`POST /api/v1/auth/citizen/login`) + `/api/v1/auth/me` + `/api/v1/citizen/profile` + `/api/v1/search/grievances` -> `200 OK`
- Guest session (`POST /api/v1/auth/guest/session`) -> `201 Created`
- Logout (`POST /api/v1/auth/logout`) -> revokes session (`GET /api/v1/auth/me` returns `401`)

## Local Pre-Deployment Verification Summary
- **Maven Clean Verify**: **130/130 passed** (`38/38` Surefire + `92/92` Failsafe, `0` failures, `0` errors, `0` skipped)
- **JaCoCo Coverage**: Line **83.18%**, Branch **62.19%**, Method **84.90%**
- **Docker 512 MiB Runtime (`jana-final-check:latest`)**: `311.1 MiB / 512 MiB` startup, `370.5 MiB / 512 MiB` post-traffic
- **Gitleaks**: `0` leaks in `backend/src`, `frontend/src`, and staged diffs
