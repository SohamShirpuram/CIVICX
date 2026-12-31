# Security Verification Report

- **Authentication & Authorization**: Argon2id, RS256 JWTs, refresh token rotation, mandatory privileged TOTP MFA, RBAC/ABAC (`Access`, `MultiPortalController`, `ExtensionController`), CSRF (`X-CSRF-TOKEN`), Origin allowlist (`JANA_ORIGINS`), and `municipal_app` least-privilege PostgreSQL grants.
- **Adversarial & AI Security**: `AdversarialInputGuard` strips prompt injections and logs `PROMPT_INJECTION_OR_ADVERSARIAL_INPUT` to `foundation.security_detections`; `GuruAiTaskDispatcher` masks emails/phones and rejects credentials (`SENSITIVE_DATA_PROHIBITED`); `GuruGradioClient` enforces HTTPS SSRF validation and `128 KiB` SSE cap.
- **Upload Gate**: `DOCUMENT_UPLOAD_ENABLED=false` and `CLAMAV_ENABLED=false` enforced across both document and video evidence metadata endpoints (`503 EVIDENCE_UPLOAD_DISABLED`).
- **Secret Scan**: `Select-String` scan across `backend/src` and `frontend/src` found `0` private keys or tokens.
