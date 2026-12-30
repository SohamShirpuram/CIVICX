# JANA SEVA 3.0 / GURU V3 — Remaining Work

1. **Render & Netlify Deployment + Public E2E Verification** — *Deployment / Browser approval blocked*
   - **Needed**: Approve Chrome DevTools remote debugging (`chrome://inspect/#remote-debugging` -> Allow) or trigger deploy manually on Render (`srv-dcqe41ajnfac73f7lsi0`) and Netlify (`nanded-muncipal-corp`) from `feature/authentication-layer` (`232eb63`), then run public smoke tests.
2. **GURU V3 AI Model Integration & Semantic Search** — *AI model dependent*
   - **Needed**: Teammate's FastAPI/GURU V3 model endpoint, API token, and confirmed embedding dimensions before enabling `GURU_AI_ENABLED=true` and `SEARCH_VECTOR_ENABLED=true`.
3. **Document Attachment Reactivation & Malware Scanning** — *Security limitation / External credential or paid tier dependent*
   - **Needed**: Provision a TLS-enabled `clamd` service (or higher-memory tier) and set `DOCUMENT_UPLOAD_ENABLED=true`, `CLAMAV_ENABLED=true`, `CLAMAV_HOST`, `CLAMAV_PORT`, `CLAMAV_TLS_ENABLED=true`, `SUPABASE_URL`, and `SUPABASE_SECRET_KEY`.
4. **Live Supabase Storage Verification** — *External credential dependent*
   - **Needed**: Run an authenticated upload/download smoke check against the live `GURU` bucket once `DOCUMENT_UPLOAD_ENABLED=true` and `CLAMAV_ENABLED=true` are active.
5. **Legacy Google-Only Account Password Onboarding** — *Business rule clarification / Admin workflow*
   - **Needed**: Decide whether to provide an admin-initiated password-setup link for any existing accounts in `foundation.external_identities` (`provider = 'google'`) that lack `foundation.user_credentials`.
