# JANA SEVA 3.0 / GURU V3 — Final Deployment Report

- **Deployed Code Commit Hash (`guru feature/authentication-layer`)**: `18980f656d275c5b4959986541136fba31fe585e` (`18980f6`)
- **Backend Deployment Status**: **LIVE** (`dep-dcqohmdg1s2s738vqqrg`, Render `srv-dcqe41ajnfac73f7lsi0`, finished `2026-12-30T22:46:40Z`)
- **Frontend Deployment Status**: **LIVE** (`6b358594e16b858e5f25c4b4`, Netlify `nanded-muncipal-corp` / `0da3078a-238e-43e2-ad47-07c967936364`)
- **Backend URL**: `https://guru-qyaw.onrender.com`
- **Frontend URL**: `https://nanded-muncipal-corp.netlify.app`
- **PostgreSQL Migration Status**: Flyway `V1`–`V20` validated and applied cleanly on Render PostgreSQL 18.7 (`V20__nanded_municipal_master_data.sql` seeded `1` municipality `NWMC`, `10` departments, `10` demo wards, and `16` complaint categories as clearly labeled synthetic demonstration data).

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
- `GET /api/v1/citizen/complaints?page=0&size=5` -> `200 OK` (`success=True, count=0`)
- `GET /api/v1/reference/municipalities`, `/departments`, `/wards`, `/categories`, `/categories?guestOnly=true` -> `200 OK` (`1` municipality `NWMC`, `10` departments, `10` wards, `16` total / `8` guest-eligible categories)
- Live citizen complaint lifecycle (`POST /api/v1/citizen/complaints/drafts` -> `confirm` -> `queue-position` -> `tracking` -> 2nd complaint `POST /api/v1/grievances` -> `PATCH /api/v1/citizen/complaints/{id}` -> `queue-position` -> `history`) -> `JS-2026-54663501` started at position `1`, `JS-2026-16442966` created, `PATCH` returned `UPDATED` and repositioned `JS-2026-54663501` to queue position `2` (`history` actions count `2`)
- Document upload while `DOCUMENT_UPLOAD_ENABLED=false` (`POST /api/v1/citizen/documents`) -> `HTTP 503` (`DOCUMENT_UPLOAD_DISABLED`)
- Guest session (`POST /api/v1/auth/guest/session`) -> `201 Created` (`guestId` + `guestToken`); invalid guest tracking (`POST /api/v1/guest/grievances/track`) -> `403`
- Logout (`POST /api/v1/auth/logout`) -> revokes session (`GET /api/v1/auth/me` returns `401`)

## Local Pre-Deployment Verification Summary
- **Maven Clean Verify**: **131/131 passed** (`38/38` Surefire + `93/93` Failsafe, `0` failures, `0` errors, `0` skipped)
- **Frontend Production Build**: `npm run build` (`vite v8.4.4`, `VITE_API_BASE_URL=""`, `VITE_DEV_MOCK_MODE="false"`) succeeded (`852 ms`)
- **Docker Build (`jana-v20-check:latest`)**: Succeeded cleanly
- **Gitleaks**: `0` leaks in `backend/src`, `frontend/src`, and staged diffs
