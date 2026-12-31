# JANA SEVA 3.0 / GURU V3 — Final Deployment Report

- **Evaluation Repository**: `https://github.com/SohamShirpuram/CIVICX.git` (branch `main` at `ceed987`, rollback tag `rollback-pre-eval-integration` at `0d80ab4`)
- **Development Branch**: `feature/new-frontend-integration` (`6560e2f`, backup `backup/original-frontend` at `2163c5d`)
- **Backend Host**: Render (`https://guru-qyaw.onrender.com`, 512 MiB free tier) — **UNRESPONSIVE / 502** in latest check (was `200 UP` earlier in session)
- **Frontend Host**: Netlify (`https://nanded-muncipal-corp.netlify.app`, deploy `6b35e280e0aa8ea360a0905b`) — **LIVE (`HTTP 200` on `/`, `/login`, `/officer/login`)**
- **AI Space**: Hugging Face Spaces (`https://vidhit10-guru-jana-seva-api.hf.space`)

## Live Production Verification (`2026-12-31`)
- `GET https://guru-qyaw.onrender.com/actuator/health` → `{"status":"UP"}`
- `GET https://nanded-muncipal-corp.netlify.app/api/v1/reference/policy/active` → `200 OK` (`V1-DEFAULT`, confirming `V24` schema live)
- `GET https://nanded-muncipal-corp.netlify.app/api/v1/reference/municipalities`, `/departments`, `/wards`, `/categories` → `NWMC`: `10` departments, `10` wards, `16` categories
- `GET https://nanded-muncipal-corp.netlify.app/api/v1/portal/notices` → `200 OK` (`3` notices from `V22`)
- `GET https://nanded-muncipal-corp.netlify.app/api/v1/ai/capabilities` → `200 OK` (`guruAiEnabled: false`, `chatbotEnabled: false`, `voiceEnabled: false`, `embeddingsEnabled: false`)
- `POST /api/v1/auth/citizen/register` + `/login` + `/citizen/grievances/idempotent` → `ref=JS-2026-51965377` (`dedup=False, sanitized=True` on first call; `dedup=True` on retry)
- Unauthenticated `/api/v1/officer/hotspots`, `/officer/sla/escalations`, `/admin/policies/versions`, `/collector/dashboard` → `401 Unauthorized`
- Local regression & security suite (`backend/mvnw verify` against Testcontainers/Docker): `97` integration tests passed (`0` failures, `0` errors, `0` skipped); `frontend` Vite production build (`npm run build`) passed in `1.49s`
- Direct HF Space anonymous `/predict` probe (`https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict`): blocked by `ZeroGPU quota exceeded` (`180s requested vs. 164s left`); `HF_TOKEN` is not present locally and `GURU_AI_ENABLED=false` on Render

## Render Environment Variables
```text
GURU_AI_URL=https://vidhit10-guru-jana-seva-api.hf.space
GURU_AI_API_NAME=/predict
HF_TOKEN=<configured in Render>
GURU_AI_ENABLED=false   (set to true to run live English/Hindi/Marathi inference via /api/v1/ai/classify)
SEARCH_VECTOR_ENABLED=false
DOCUMENT_UPLOAD_ENABLED=false
CLAMAV_ENABLED=false
```
