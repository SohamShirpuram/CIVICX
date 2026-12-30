# Document Security Guide

## 1. Storage Architecture
- **Provider:** Supabase Storage (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_STORAGE_BUCKET=GURU`).
- **Access Model:** Private bucket only; backend-mediated uploads and short-lived signed download URLs. `SUPABASE_SECRET_KEY` is never exposed to citizens, frontend code, or GURU AI.

## 2. Upload Validation
- Maximum file size: `5 MB` (`spring.servlet.multipart.max-file-size: 5MB`, `max-request-size: 6MB`).
- Allowed formats: PDF, JPEG, PNG (validated by extension, MIME type, and file signature/magic bytes).
- Randomized UUID-based object keys prevent path traversal and enumeration.

## 3. Malware Scanning Status
- Active inline antivirus scanning (e.g., ClamAV daemon) is **not** bundled in the 512 MiB Render Free container due to RAM constraints.
- Documents must be treated as untrusted downloads (`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`) until an external scanner integration is attached.
