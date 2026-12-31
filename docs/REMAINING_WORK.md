# JANA SEVA 3.0 / GURU V3 — Remaining Work

1. **Provide `HF_TOKEN` for Live Hugging Face Space Verification (Blocker)**
   - `https://vidhit10-guru-jana-seva-api.hf.space` returned `ZeroGPU quota exceeded (180s requested vs. 163s left)` on anonymous requests.
   - Supply a valid `HF_TOKEN` (set in local env and Render) to execute live English, Hindi, and Marathi predictions, verify the actual returned JSON fields and latency, and then set `GURU_AI_ENABLED=true`.
2. **Hugging Face Space API Extensions (if needed from AI teammate)**
   - `/gradio_api/info` currently exposes only `/predict` (`complaint: str -> json`). Separate endpoints are not yet exposed for conversational `CHAT`, `PROCESS_AUDIO`, or numerical `GENERATE_EMBEDDING` (384-dim pgvector). Those remain gated off (`false` / `501 GURU_TASK_UNSUPPORTED`) until added to the Space.
3. **Git Push & Cloud Redeploy**
   - Commit verified local changes, push to `guru/feature/authentication-layer`, update Render env vars, and deploy Render + Netlify once live inference is verified (or deploy now with `GURU_AI_ENABLED=false`).
4. **Live Privileged MFA Verification**
   - Provision/activate staff accounts and complete interactive TOTP MFA login on the public Officer, Admin, and Collector portals.
