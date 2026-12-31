# JANA SEVA 3.0 / GURU V3 — Final Feature Status

| Feature Area | Status | Notes / Evidence |
|---|---|---|
| Citizen Email + Password Auth & Session Management | **COMPLETE** | RS256 JWT, Argon2id, refresh rotation, reuse detection, CSRF, `SessionIT` + `IdentityIT` |
| Staff Auth, Mandatory TOTP MFA & Multi-Portal RBAC | **COMPLETE** | `OFFICER`, `MUNICIPAL_ADMIN`, `SECURITY_ADMIN`, `SUPER_ADMIN`, `COLLECTOR` (`V23`), `MultiPortalSecurityIT` |
| Unified Multi-Department Portals (Officer, Admin, Collector) | **COMPLETE** | `MultiPortalController.java`, `OfficerPortalPage.jsx`, `AdminPortalPage.jsx`, `CollectorPortalPage.jsx` |
| Municipal Master Data & Portal Content | **COMPLETE** | 10 active departments (`V20`), notices/GIS/officials (`V22`), Official State Leadership section (`HomePage.jsx`) |
| Conventional Search (PostgreSQL FTS + `pg_trgm`) | **COMPLETE** | `ConventionalSearchAndGatewayIT` |
| Document Attachments (`DOCUMENT_UPLOAD_ENABLED=false`) | **DISABLED BY DESIGN** | Temporarily disabled on 512 MiB tier due to ClamAV memory constraint |
| GURU AI Gradio Backend & Capability Gating | **PARTIAL / BLOCKED** | `GuruGradioClient` + `GuruAiTaskDispatcher` + `GuruAiController` implemented & unit/IT verified (`GuruGradioClientTest`, `GuruAiControllerIT`); live Space inference blocked by ZeroGPU quota without `HF_TOKEN` |
| GURU Conversational Chatbot (`CHAT`) | **UNSUPPORTED** | Hugging Face Space `/gradio_api/info` exposes `/predict` only; no chat endpoint |
| GURU Voice / Audio Processing (`PROCESS_AUDIO`) | **UNSUPPORTED** | Hugging Face Space `/gradio_api/info` exposes `/predict` only; no audio endpoint |
| pgvector Semantic Embeddings (`SEARCH_VECTOR_ENABLED=false`) | **DISABLED BY DESIGN** | pgvector schema/HNSW preserved; `/predict` does not expose embeddings |
