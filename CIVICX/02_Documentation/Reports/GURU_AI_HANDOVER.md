# JANA SEVA 3.0 / GURU V3 — GURU AI Handover Checklist

## Pre-Conditions
- `GURU_AI_ENABLED=false` (`jana.features.ai-mode=DISABLED`) and `SEARCH_VECTOR_ENABLED=false` remain off until the teammate's model is supplied and verified.
- Internal OAuth 2.0 Client Credentials (`POST /api/v1/auth/machine/token`, `ROLE_GURU_SERVICE`) and `GuruGatewayService` circuit breaker (3 failures / 30s open, 3s timeout) are preserved.
- Database schema provisions `vector(384)` with HNSW cosine indexes (`V18__hybrid_search_pgvector_rag.sql`).

## Handover Items Required From AI Team
1. Model endpoint URL (HTTPS) and authentication method / API credential (`GURU_AI_BASE_URL`, `GURU_AI_API_TOKEN`).
2. Model ID & version (`GURU_AI_MODEL_ID`) for `embedding_model_version` tracking.
3. Exact request/response JSON schemas and error response format.
4. Supported capabilities (`CONVERSATION`, `SPEECH_TRANSCRIPTION`, `COMPLAINT_EXTRACTION`, `CATEGORY_RECOMMENDATION`, `DEPARTMENT_RECOMMENDATION`, `SEVERITY_RECOMMENDATION`, `SUMMARIZATION`, `DUPLICATE_SIMILARITY`, etc.).
5. Supported languages (`EN`, `MR`, `HI`), input formats, and audio formats (if voice is supported).
6. Embedding support and exact vector dimension (confirm `384` or supply new Flyway migration if different).
7. Expected p95 latency (adjust `jana.ai.timeout-ms` if > 3000 ms).
