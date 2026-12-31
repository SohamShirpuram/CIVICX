# Authentication Root Cause Report

## 1. Issue Summary
Newly registered citizen accounts were persisted in PostgreSQL (`foundation.users` status `ACTIVE`, `foundation.user_credentials` populated), yet `POST /api/v1/auth/citizen/login` returned `HTTP 401 {"status":401}` when running in the local `dev` Spring profile without `JANA_DEV_KEYS` configured.

## 2. Root Cause
- In `backend/src/main/java/com/janaseva/auth/rbac/HumanKeys.java`, `HumanKeys.Config.humanKeys(Environment)` maps `"dev"` -> `JANA_DEV_KEYS`, `"test"` -> `JANA_TEST_KEYS`, and default -> `JANA_PROD_KEYS`.
- Neither `local.ps1` nor `.env.example` defined `JANA_DEV_KEYS`. When `dir == null`, `HumanKeys` initialized with `active = null`.
- During login, `HumanSessions.open(...)` -> `issue(...)` checks `if (keys.active == null || !trusted(keys.active)) throw deny();` (`AccessDeniedException`), which `Errors.denied(...)` mapped to `401 {"status":401}` because `SecurityContextHolder` is anonymous during login.
- Additionally, `local` runs on Windows without `-Duser.timezone=UTC` caused PostgreSQL `TimeZone "Asia/Calcutta"` startup errors on Alpine Postgres, and `BrowserTokens` uses `__Secure-jana-refresh` (`Secure; HttpOnly; SameSite=Strict`) which requires HTTPS (or browser `localhost` trustworthy-origin handling) for refresh cookie transmission.

## 3. Files Modified & Fixes Applied
- `backend/src/main/java/com/janaseva/auth/rbac/HumanKeys.java`: In `dev` profile, if `JANA_DEV_KEYS` is unset/blank, automatically creates and persists an ephemeral 2048-bit RSA PKCS#8 keypair in `${java.io.tmpdir}/jana-dev-keys/active.pk8` (`prod` and `test` behavior unchanged).
- `local.ps1`: Added default `JANA_DEV_KEYS` pointing to `backend\.local\dev-keys`.
- `.env.example`: Documented `JANA_DEV_KEYS` alongside `JANA_PROD_KEYS`.

## 4. Verification
- Reproduced original `401 {"status":401}` on `POST http://localhost:5173/api/v1/auth/citizen/login` immediately after `201 Created` on `POST /api/v1/auth/citizen/register`.
- After applying `JANA_DEV_KEYS` + `HumanKeys` fix: verified `register` (`ACTIVE`) -> `login` (`accessToken` issued) -> `GET /api/v1/auth/me` (`200`, `HUMAN`, `ACTIVE`) -> `logout` (`200`) -> `relogin` (`accessToken` issued) -> citizen calling `/api/v1/admin/security/detections` (`403`), plus full `mvnw clean verify` regression suite.
