# Jana Seva 3.0 — GURU V3 Integration Guide

- **Machine Identity & Token Endpoint:** `POST /api/v1/auth/machine/token` (`{"clientId":"GURU_V3_SVC","clientSecret":"..."}`)
- **Token Properties:** 5-minute (`300s`) RS256 JWT, `aud = GURU_API` (or `JANA_CALLBACK`), `scp = [...]`. `HumanKeys.verify()` rejects all machine tokens.
- **Database Isolation:** `municipal_app` verifies service secrets via `foundation.verify_service_secret(...)` (`SECURITY DEFINER`); GURU FastAPI has zero direct PostgreSQL, Redis, or Supabase access.
- **AI Gateway (`GuruGatewayService`):** `GURU_AI_ENABLED=false` (`DISABLED` mode) by default; `MOCK` mode blocked in `prod` by `MockAiGuard`; `LIVE` mode requires `GURU_AI_BASE_URL` and enforces 3s timeout + circuit breaker + human-review-required flag.
