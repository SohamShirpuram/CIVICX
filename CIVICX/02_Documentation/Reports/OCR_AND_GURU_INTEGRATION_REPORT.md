# JANA SEVA 3.0 — Independent OCR & Hugging Face GURU AI Integration Report

## 1. Independent OCR & Document Intelligence Engine (`ocr-service/`)
- **Technology**: Python FastAPI (`uvicorn`), OpenCV (`opencv-python-headless`), PyMuPDF (`fitz`), Pillow, Pydantic v2, `pytesseract` + `RapidOCR` (`Dockerfile` with `tesseract-ocr-eng`, `tesseract-ocr-hin`, `tesseract-ocr-mar` and `rapidocr-onnxruntime`).
- **Endpoints**:
  - `GET /ocr/health` — reports service & available OCR engines.
  - `GET /ocr/schemas` — returns configurable JSON document schemas (`ocr-service/schemas/document_schemas.json` for `BIRTH_CERTIFICATE`, `DEATH_CERTIFICATE`, `IDENTITY_PROOF`, `ADDRESS_PROOF`, `FOOD_LICENCE`, `BUILDING_PERMISSION`, `LICENCE_RENEWAL`).
  - `POST /ocr/analyze` — validates PDF/JPG/JPEG/PNG magic bytes & size (<=5 MB), runs OpenCV quality checks (blur, low resolution, brightness/contrast, glare/shadow, skew/rotation correction, cropped/missing edges), extracts text & structured fields, checks expiry & SHA-256/dHash duplicates, performs ELA + photo-region authenticity indicators (`authenticity_verified` is always `false`), and returns one of `VALIDATED`, `RESUBMISSION_REQUIRED`, or `MANUAL_VERIFICATION_REQUIRED` with `en`/`mr`/`hi` citizen feedback.
  - `POST /ocr/consistency` — cross-document name/DOB consistency & duplicate detection.
- **Spring Boot & Database Integration**:
  - Flyway `V21__ocr_document_intelligence.sql` adds OCR verification columns to `foundation.document_verifications` and seeds 5 `NWMC` `application_service_types`.
  - `OcrGatewayClient.java` (`OCR_SERVICE_URL`, `OCR_SERVICE_TOKEN`, `OCR_ENABLED`) with SSRF validation, circuit breaker, correlation IDs, and fail-safe fallback to `MANUAL_VERIFICATION_REQUIRED`.
  - `DocumentIntelligenceService.java` connects `DocumentService` -> `OcrGatewayClient` -> `GuruGatewayService` -> `DocumentVerificationService`, never allowing AI/OCR to issue official approvals/rejections.
  - `ApplicationWorkflowController.java` exposes `/api/v1/applications/service-types`, `/api/v1/applications`, `/api/v1/applications/{id}/documents`, `/api/v1/applications/{id}/verify-documents`, `/api/v1/officer/applications`, and `/api/v1/officer/applications/{id}/decision`.
  - Frontend helpers added in `frontend/src/api/citizenApi.js` and `frontend/src/api/staffApi.js`.

## 2. Hugging Face GURU AI Classification Integration (`Vidhit10/guru-jana-seva-api`)
- **Backend**:
  - `GuruGradioClient.java` connects to `GURU_AI_BASE_URL` (default `https://vidhit10-guru-jana-seva-api.hf.space`) using Gradio REST queue + SSE (`POST /gradio_api/call/predict` -> `GET /gradio_api/call/predict/{event_id}`), optional `HF_TOKEN` (`X-HF-Authorization: Bearer ...`, never exposed to browser or logged), configurable `GURU_AI_TIMEOUT` (default `45000` ms), circuit breaker, and SSRF validation.
  - `GuruAiController.java` exposes rate-limited `POST /api/v1/ai/classify`.
- **Frontend**:
  - `classifyComplaintWithGuru` in `frontend/src/api/citizenApi.js` and "Analyse with GURU AI" button + dynamic JSON result panel + loading/error/retry states in `frontend/src/components/RegisterPage.jsx`.

## 3. Environment Variables
- `OCR_ENABLED` (`false` default in prod), `OCR_SERVICE_URL`, `OCR_SERVICE_TOKEN`, `DOCUMENT_UPLOAD_ENABLED` (`false` default in Render Free 512 MiB).
- `GURU_AI_BASE_URL` (`https://vidhit10-guru-jana-seva-api.hf.space`), `HF_TOKEN` (optional for public Space), `GURU_AI_TIMEOUT` (`45000`).
