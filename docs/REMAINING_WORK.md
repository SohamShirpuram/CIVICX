# JANA SEVA 3.0 / GURU V3 — Remaining Work

1. **Restore Render Service Health & Enable `GURU_AI_ENABLED=true` for Live EN/HI/MR Inference Verification**
   - `https://guru-qyaw.onrender.com/actuator/health` returned `502 Bad Gateway` / timed out (`HTTP 000`) during final public E2E verification, blocking live proxied API checks and `GURU_AI_ENABLED=true` toggle/inference.
   - `HF_TOKEN` is configured in Render (not available locally); direct anonymous calls to `https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict` fail with `ZeroGPU quota exceeded` (`180s requested vs. 164s left`).
   - Once Render is healthy (`200 UP`), verify `HF_TOKEN` inference, set `GURU_AI_ENABLED=true` in Render (`https://dashboard.render.com/web/srv-dcqe41ajnfac73f7lsi0/env`), and run live English, Hindi, and Marathi predictions through `https://nanded-muncipal-corp.netlify.app/api/v1/ai/classify`.
2. **Hugging Face Space API Extensions (from AI teammate)**
   - `/gradio_api/info` currently exposes only `/predict`. Separate endpoints are not yet exposed for `CHAT`, `PROCESS_AUDIO`, or numerical `GENERATE_EMBEDDING` (384-dim pgvector).
3. **Live Privileged MFA End-to-End Verification**
   - Provision/activate staff accounts and complete interactive TOTP MFA login on the public Officer, Admin, and Collector portals.
