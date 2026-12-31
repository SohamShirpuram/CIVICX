# GURU V3 — AI Security & Privacy Report

## 1. Credential & Secret Isolation
- `HF_TOKEN` is read exclusively by the Spring Boot backend (`GuruGradioClient`) and sent only in `X-HF-Authorization: Bearer <token>` to the validated HTTPS Hugging Face Space URL.
- Never exposed to React/Vite (`VITE_*`), browser JavaScript, logs, or responses.
- Database credentials, JWTs, refresh tokens, MFA secrets, and Supabase keys are never transmitted to Hugging Face.

## 2. Input & Output Hardening
- **Input Size Cap**: `complaint` restricted to `1..4000` characters (`@NotBlank @Size(max = 4000)`).
- **PII Minimization & Secret Rejection**: `GuruAiTaskDispatcher.minimizeInput()` masks email addresses (`[EMAIL]`) and Indian mobile numbers (`[PHONE]`) before external inference, and rejects inputs containing `bearer `, `password=`, `refresh_token`, or `-----BEGIN` (`400 SENSITIVE_DATA_PROHIBITED`).
- **Response Size Cap**: `GuruGradioClient.parseSseStream()` enforces `MAX_SSE_BYTES = 131_072` (128 KiB) to protect Render's 512 MiB memory budget.
- **Untrusted Output Validation**: `GuruAiController.mapToMasterData()` resolves returned `department`/`category`/`severity` values strictly against active `foundation.departments`, active `foundation.complaint_categories`, and `MINOR|MODERATE|MAJOR|CRITICAL`. Unknown labels are dropped. AI output cannot authorize guest submission of major complaints or mutate database state directly.

## 3. Transport, SSRF, Rate Limiting & Resilience
- **HTTPS + SSRF Guard**: `OutboundUrlValidator.validateHttpsPublic(baseUrl, null)` runs before outbound calls.
- **Distributed Rate Limiting**: `30` requests / `60s` per resolved client IP via Redis (`DistributedRateLimiter`).
- **Bounded Concurrency & Cache**: `Semaphore(2)` caps concurrent inference threads; 5-minute SHA-256 cache (max 100 entries) prevents duplicate ZeroGPU calls.
- **Circuit Breaker & Quota Handling**: `ResilienceExecutor` + immediate non-retryable `503 GURU_AI_QUOTA_EXCEEDED` when ZeroGPU quota is exhausted.
- **CSRF & Origin**: `POST /api/v1/ai/classify` and `POST /api/v1/ai/dispatch` remain protected by Spring Security CSRF (`X-CSRF-TOKEN`) and `JANA_ORIGINS`.
