# Render Deployment Guide

## 1. Blueprint Overview (`render.yaml`)
- **Service:** `jana-seva-backend` (`env: docker`, `region: singapore`, `plan: free`, `autoDeployTrigger: "off"`, `rootDir: backend`, `dockerfilePath: ./Dockerfile`, `healthCheckPath: /actuator/health`).
- **Database:** `jana-seva-db` (`plan: free`, `region: singapore`, `databaseName: janaseva`, `user: municipal_migration`).

## 2. Pre-Deployment Manual Steps
1. Apply the Blueprint in Render (do **not** auto-deploy yet).
2. Connect to `jana-seva-db` as `municipal_migration` and provision the least-privilege `municipal_app` role (including `SELECT, INSERT` on `foundation.security_detections` and `foundation.audit_chain`).
3. Populate all `sync: false` secrets in the Render dashboard (`JANA_DB_PASSWORD`, `SPRING_DATA_REDIS_PASSWORD`, `JANA_PROD_KEYS`, `JANA_JWT_ISSUER`, `JANA_OTP_HMAC_SECRET`, `JANA_MFA_ENCRYPTION_KEY`, `JANA_AUDIT_HMAC_SECRET`, `JANA_ORIGINS`, `SUPABASE_SECRET_KEY`, `GMAIL_*`).
4. Trigger a manual deploy and verify `/actuator/health` returns `200 OK` (`{"status":"UP"}`).
5. Once live URLs are assigned, register the Google OAuth callback URL (`<APP_BACKEND_URL>/api/v1/auth/oauth/google/callback`) and set `AUTH_GOOGLE_ENABLED=true` if desired.
