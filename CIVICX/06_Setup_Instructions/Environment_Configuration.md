# Environment Configuration (Team CIVICX)

All sensitive values must be supplied via environment variables or Render/Netlify secrets — never commit secrets to Git.

## Backend (Render / Local)
- `SPRING_PROFILES_ACTIVE=prod` (or `dev` locally)
- `JANA_PG_HOST`, `JANA_PG_PORT`, `JANA_DB_PASSWORD`, `JANA_MIGRATION_PASSWORD`
- `JANA_REDIS_HOST`, `JANA_REDIS_PORT`, `JANA_REDIS_PASSWORD`
- `JANA_RSA_PRIVATE_KEY_BASE64` (PKCS#8 RS256 signing key)
- `JANA_MFA_ENCRYPTION_KEY`, `JANA_AUDIT_HMAC_SECRET`, `JANA_OTP_HMAC_SECRET`
- `JANA_ORIGINS=https://nanded-muncipal-corp.netlify.app`
- `GURU_AI_URL=https://vidhit10-guru-jana-seva-api.hf.space`
- `GURU_AI_API_NAME=/predict`
- `HF_TOKEN=<Hugging Face token with ZeroGPU quota>`
- `GURU_AI_ENABLED=false` (set `true` after live inference verification)
- `SEARCH_VECTOR_ENABLED=false`
- `DOCUMENT_UPLOAD_ENABLED=false`
- `CLAMAV_ENABLED=false`

## Frontend (Netlify / Vite)
- `VITE_API_BASE_URL=` (empty for same-origin `/api/v1/*` proxy)
- `VITE_DEV_MOCK_MODE=false`
- `VITE_PUBLIC_APP_URL=https://nanded-muncipal-corp.netlify.app`
