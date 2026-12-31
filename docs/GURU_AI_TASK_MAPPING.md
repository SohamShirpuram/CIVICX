# GURU V3 — AI Task Mapping

| Logical Task | Website Location | Backend Service | Model API Function | Status | Fallback Behavior |
|---|---|---|---|---|---|
| `CLASSIFY_COMPLAINT` | Citizen `RegisterPage.jsx` ("Analyse with GURU AI") | `GuruAiTaskDispatcher` → `GuruGradioClient` | `/predict` | **BLOCKED** (code complete; live Space ZeroGPU quota exhausted without `HF_TOKEN`) | Manual department/category selection |
| `DETECT_LANGUAGE` | Complaint classification flow | `GuruAiTaskDispatcher` (reuses `/predict` cache) | `/predict` | **BLOCKED** (pending `HF_TOKEN` live run) | Preserves original text as entered |
| `RECOMMEND_DEPARTMENT` | `RegisterPage.jsx` ("Apply Verified Suggestion") | `GuruAiController.mapToMasterData` | `/predict` | **BLOCKED** (pending `HF_TOKEN` live run) | Manual dropdown from `foundation.departments` |
| `CLASSIFY_SEVERITY` | `RegisterPage.jsx` / backend validation | `GuruAiController.mapToMasterData` | `/predict` | **BLOCKED** (pending `HF_TOKEN` live run) | Backend category/default severity; guest major complaints blocked |
| `SUMMARIZE_COMPLAINT` | `POST /api/v1/ai/dispatch` | `GuruAiTaskDispatcher` (reuses `/predict` cache) | `/predict` | **BLOCKED** (pending `HF_TOKEN` live run) | Displays original complaint text |
| `EXTRACT_COMPLAINT_FIELDS` | `POST /api/v1/ai/dispatch` | `GuruAiTaskDispatcher` (reuses `/predict` cache) | `/predict` | **BLOCKED** (pending `HF_TOKEN` live run) | Manual form fields |
| `IDENTIFY_MISSING_INFORMATION` | `POST /api/v1/ai/dispatch` | `GuruAiTaskDispatcher` (reuses `/predict` cache) | `/predict` | **BLOCKED** (pending `HF_TOKEN` live run) | Standard form validation |
| `CHAT` | `ChatbotWidget.jsx` | `GuruAiTaskDispatcher` (`501 GURU_TASK_UNSUPPORTED`) | None in `/gradio_api/info` | **UNSUPPORTED** | `ChatbotWidget` / `queryAssistant` fail closed; directs to form |
| `PROCESS_AUDIO` | Voice input (disabled) | `GuruAiTaskDispatcher` (`501 GURU_TASK_UNSUPPORTED`) | None in `/gradio_api/info` | **UNSUPPORTED** | Disabled; text input required |
| `GENERATE_EMBEDDING` | pgvector semantic search | `FeatureFlags.searchVectorEnabled=false` | None in `/gradio_api/info` | **DISABLED BY DESIGN** | Conventional PostgreSQL FTS + `pg_trgm` active |
