# JANA SEVA 3.0 / GURU V3 — Remaining Work

1. **GURU V3 AI Model Integration & Semantic Search** — *AI model dependent*
   - **Needed**: Teammate's FastAPI/GURU V3 model endpoint, API token, and confirmed embedding dimensions before enabling `GURU_AI_ENABLED=true` and `SEARCH_VECTOR_ENABLED=true`.
2. **Document Attachment Reactivation & Malware Scanning** — *Security limitation / External credential or paid tier dependent*
   - **Current State**: `DOCUMENT_UPLOAD_ENABLED=false` and `CLAMAV_ENABLED=false` in production because ClamAV cannot run within the 512 MiB Render Free RAM limit. Existing document access authorization, quarantine checks, and Supabase Storage configuration remain preserved.
   - **Reactivation Procedure**: Provision a TLS-enabled `clamd` service (or higher-memory tier) and set `DOCUMENT_UPLOAD_ENABLED=true`, `CLAMAV_ENABLED=true`, `CLAMAV_HOST`, `CLAMAV_PORT`, `CLAMAV_TLS_ENABLED=true`, `SUPABASE_URL`, and `SUPABASE_SECRET_KEY`. Uploads continue to fail closed if the scanner is unavailable.
3. **Live Supabase Storage Verification** — *External credential dependent*
   - **Needed**: Run an authenticated upload/download smoke check against the live `GURU` bucket on Render once `DOCUMENT_UPLOAD_ENABLED=true` and `CLAMAV_ENABLED=true` are active.
4. **Legacy Google-Only Account Password Onboarding** — *Business rule clarification / Admin workflow*
   - **Needed**: Decide whether to provide an admin-initiated password-setup link for any existing accounts in `foundation.external_identities` (`provider = 'google'`) that lack `foundation.user_credentials`.
5. **Commit, Push, and Deploy** — *Deployment approval required*
   - **Needed**: Developer approval to commit local changes on `feature/authentication-layer`, push to `guru`, and redeploy Render and Netlify.
