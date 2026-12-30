# JANA SEVA 3.0 / GURU V3 — Deployment Readiness Report

## Docker & Render Free-Tier (512 MiB RAM) Compatibility
- **Dockerfile**: Multi-stage build (`maven:3.9-eclipse-temurin-21` -> `eclipse-temurin:21-jre-alpine`), runs as non-root `10001:10001`.
- **Entrypoint (`backend/entrypoint.sh`)**: Decodes `JANA_RSA_PRIVATE_KEY_BASE64` into `/app/keys/active.pk8` (`chmod 600`), exports `JANA_PROD_KEYS=/app/keys`, unsets the Base64 env var, and launches with `-XX:MaxRAMPercentage=48 -XX:ActiveProcessorCount=2 -Duser.timezone=UTC`.
- **HikariCP**: `maximum-pool-size: 4`, `minimum-idle: 1` (compatible with Render PostgreSQL & 512 MiB RAM).
- **Verified Docker Build**: `docker build -t jana-no-oauth-check:latest backend` succeeded (`eclipse-temurin:21-jre-alpine`).

## Required Render Environment Variables
- **Required**:
  - `SPRING_PROFILES_ACTIVE=prod`
  - `JANA_PG_HOST`, `JANA_PG_PORT=5432`, `JANA_DATABASE`, `JANA_DB_USER=municipal_app`, `JANA_DB_PASSWORD`, `JANA_MIGRATION_USER`, `JANA_MIGRATION_PASSWORD`
  - `JANA_REDIS_HOST`, `JANA_REDIS_PORT`, `JANA_REDIS_PASSWORD`, `SPRING_DATA_REDIS_SSL_ENABLED=true`
  - `JANA_RSA_PRIVATE_KEY_BASE64`, `JANA_JWT_ISSUER`
  - `JANA_OTP_HMAC_SECRET`, `JANA_MFA_ENCRYPTION_KEY`, `JANA_AUDIT_HMAC_SECRET`
  - `JANA_ORIGINS=https://nanded-muncipal-corp.netlify.app`
  - `DOCUMENT_UPLOAD_ENABLED=false` (temporarily disabled under 512 MiB RAM limit; set `true` only with `CLAMAV_ENABLED=true` and valid `clamd` + `SUPABASE_*` settings)
  - `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_STORAGE_BUCKET=GURU` (preserved for existing document retrieval and future reactivation)
  - `GURU_AI_ENABLED=false`, `SEARCH_VECTOR_ENABLED=false`
- **No Longer Required (Safe to Remove)**:
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_GOOGLE_ENABLED`, `AUTH_EMAIL_OTP_ENABLED`, `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER_EMAIL`.

## Netlify Compatibility
- `netlify.toml` / `frontend/netlify.toml` proxy `/api/v1/*` to `https://guru-qyaw.onrender.com/api/v1/:splat` before SPA fallback.
- `VITE_API_BASE_URL` empty (same-origin proxy), `VITE_DEV_MOCK_MODE=false`.
- Frontend production build (`npm run build`) passed.

## Readiness Status
**READY FOR COMMIT, PUSH, AND DEPLOYMENT** (awaiting developer approval).
