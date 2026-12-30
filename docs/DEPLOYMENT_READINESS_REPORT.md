# Deployment Readiness Report

## Summary
The Jana Seva 3.0 / GURU V3 backend is **locally verified and deployment-ready** for Render Free (512 MiB Docker Web Service + Render PostgreSQL + Upstash Redis + Supabase Storage), pending manual cloud secret provisioning and owner approval to deploy.

## Verified Evidence
- `.\mvnw.cmd -B -ntp clean verify`: **110 / 110** passing (`24` unit + `86` integration), `183` classes analyzed by JaCoCo.
- `backend/scan.ps1`: `176` Maven dependencies checked, **0** OSV vulnerabilities.
- Docker Gitleaks (`backend/src`): `600.16 KB` scanned, **0** leaks.
- 512 MiB Docker Smoke (`jana-final:verify`): `UP uid=10001`, `323.6MiB / 512MiB` (peak `344444928` bytes), exit `143`, `OOMKilled=false`.

## Deferred External Integrations & Manual Owner Actions
1. **Render PostgreSQL Least-Privilege User:** Create/grant `municipal_app` from `municipal_migration` and set `JANA_DB_PASSWORD`.
2. **Production Secrets in Render:** Set `JANA_PROD_KEYS`, `JANA_JWT_ISSUER`, `JANA_OTP_HMAC_SECRET`, `JANA_MFA_ENCRYPTION_KEY`, `JANA_AUDIT_HMAC_SECRET` (>= 32 chars), `SPRING_DATA_REDIS_PASSWORD`, `SUPABASE_SECRET_KEY`, `GMAIL_*`, `JANA_ORIGINS`.
3. **Cloudflare Turnstile (Optional at Launch):** `TURNSTILE_ENABLED=false` by default; set `true` + `TURNSTILE_SECRET_KEY` once widget is created.
4. **Google OAuth & WebAuthn:** `AUTH_GOOGLE_ENABLED=false` and `AUTH_WEBAUTHN_ENABLED=false` in `render.yaml` until final Render/Netlify domains are registered.
5. **GURU V3 AI:** `GURU_AI_ENABLED=false`; backend operates without AI credentials.
