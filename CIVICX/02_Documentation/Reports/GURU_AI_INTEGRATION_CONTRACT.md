# JANA SEVA 3.0 / GURU V3 — GURU AI Integration Contract (Provisional)

## Current State
- `GURU_AI_ENABLED=false` (`jana.features.ai-mode=DISABLED`)
- `SEARCH_VECTOR_ENABLED=false`
- Manual citizen complaint submission, deterministic department routing, queue ordering, and conventional PostgreSQL FTS/`pg_trgm` search operate independently of the GURU AI service.

## Gateway & Security Boundary (`GuruGatewayService.java`, `MachineAuthService.java`)
- **Identity**: `ROLE_GURU_SERVICE` via `POST /api/v1/auth/machine/token` (OAuth 2.0 Client Credentials, separate from removed Google OAuth).
- **Data Minimization**: `GuruGatewayService` rejects inputs > 32 KB and rejects payloads containing `password`, `bearer `, or `refresh_token`. GURU never receives DB credentials, human JWT signing keys, refresh tokens, MFA secrets, or direct PostgreSQL/Redis access.
- **Resilience**: `ResilienceExecutor` circuit breaker (3 failures / 30s open), 3s connect/read timeout, bounded retries, automatic fallback to `DISABLED` manual mode.

## Provisional Capabilities (`GuruGatewayService.Capability`)
`CONVERSATION`, `SPEECH_TRANSCRIPTION`, `COMPLAINT_EXTRACTION`, `CATEGORY_RECOMMENDATION`, `DEPARTMENT_RECOMMENDATION`, `SEVERITY_RECOMMENDATION`, `MISSING_INFO_DETECTION`, `SUMMARIZATION`, `DUPLICATE_SIMILARITY`, `RESOLUTION_TIME_RECOMMENDATION`, `OCR`, `DOCUMENT_EXTRACTION`, `DOCUMENT_CONSISTENCY`, `KNOWLEDGE_RETRIEVAL`, `WORKFLOW_ASSESSMENT`.

## pgvector Readiness (`V18__hybrid_search_pgvector_rag.sql`, `HybridSearchService.java`)
- Schema currently provisions `vector(384)` with HNSW cosine index (`idx_grievances_embedding_hnsw`, `idx_knowledge_chunks_embedding_hnsw`) and `embedding_model_version` tracking.
- **Contract Rule**: Do not enable `SEARCH_VECTOR_ENABLED=true` until the AI team confirms the production embedding dimension (384 vs other), model version, and HTTP endpoint contract.
