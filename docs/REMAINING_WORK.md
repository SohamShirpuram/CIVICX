# JANA SEVA 3.0 / GURU V3 — Remaining Work

1. **Enable `GURU_AI_ENABLED=true` in Render & Run Live EN/HI/MR Inference Verification**
   - `HF_TOKEN` is configured in Render (not available in local env), and commit `381aef8` is live, but `GURU_AI_ENABLED` is currently `false` (`GET /api/v1/ai/capabilities` returns `guruAiEnabled: false`, `POST /api/v1/ai/classify` returns `503 GURU_AI_DISABLED`).
   - Direct anonymous calls to `https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict` fail with `ZeroGPU quota exceeded` (`180s requested vs. 164s left`).
   - Toggle `GURU_AI_ENABLED=true` in Render (`https://dashboard.render.com/web/srv-dcqe41ajnfac73f7lsi0/env`) or provide `HF_TOKEN` locally, then run live English, Hindi, and Marathi predictions through `https://nanded-muncipal-corp.netlify.app/api/v1/ai/classify`.
2. **Hugging Face Space API Extensions (from AI teammate)**
   - `/gradio_api/info` currently exposes only `/predict`. Separate endpoints are not yet exposed for `CHAT`, `PROCESS_AUDIO`, or numerical `GENERATE_EMBEDDING` (384-dim pgvector).
3. **Live Privileged MFA End-to-End Verification**
   - Provision/activate staff accounts and complete interactive TOTP MFA login on the public Officer, Admin, and Collector portals.
