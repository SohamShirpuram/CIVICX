# GURU V3 — AI API Contract (`Vidhit10/guru-jana-seva-api`)

**Inspected Space:** `Vidhit10/guru-jana-seva-api`
**Base URL:** `https://vidhit10-guru-jana-seva-api.hf.space`
**Discovery Endpoint:** `GET /gradio_api/info` (HTTP `200`, `api_visibility: "public"`)

## 1. Discovered Endpoints

| Function | Visibility | Protocol | Status |
|---|---|---|---|
| `/predict` | `public` | Gradio HTTP Queue (`POST /gradio_api/call/predict`) + SSE (`GET /gradio_api/call/predict/{event_id}`) | **Discovered** (ZeroGPU quota exhausted on anonymous IP) |
| Conversational Chat | Not exposed | — | **UNSUPPORTED** |
| Voice / Audio Input | Not exposed | — | **UNSUPPORTED** |
| Numerical Embeddings | Not exposed | — | **UNSUPPORTED** |

*(Internal `/config` functions `js_fn`, `lambda`, `lambda_1`, `js_fn_1`, `js_fn_2` are `private` or `undocumented` Gradio UI helpers with no public inference contract.)*

## 2. Exact Request & Response Format (`/predict`)

### Step 1: Submit Prediction
```http
POST https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict
Content-Type: application/json
X-HF-Authorization: Bearer <HF_TOKEN>   (optional; required when anonymous ZeroGPU quota is exhausted)

{"data": ["<complaint string, max 4000 chars>"]}
```
Response (`200 OK`):
```json
{"event_id": "<EVENT_ID>"}
```

### Step 2: Stream Result (SSE)
```http
GET https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict/<EVENT_ID>
Accept: text/event-stream
X-HF-Authorization: Bearer <HF_TOKEN>   (optional)
```
Observed SSE events:
- `event: heartbeat` / `data: null`
- `event: complete` / `data: [<str | float | bool | list | dict>]`
- `event: error` / `data: {"error": "You have exceeded your ZeroGPU quota (180s requested vs. 163s left). Try again in 19:56:44. Authenticate with a Hugging Face token for more quota - https://huggingface.co/settings/tokens", "duration": 10, "visible": true, "title": "ZeroGPU quota exceeded"}`

## 3. Backend Proxy Endpoints

- `GET /api/v1/ai/capabilities` — Returns `{ guruAiEnabled, spaceUrl, apiName, chatbotEnabled: false, voiceEnabled: false, embeddingsEnabled: false, supportedTasks, unsupportedTasks }`.
- `POST /api/v1/ai/classify` — Executes `CLASSIFY_COMPLAINT` via `GuruAiTaskDispatcher` + `GuruGradioClient` and maps verified master-data labels.
- `POST /api/v1/ai/dispatch` — Centralized dispatcher for logical `AiTask` values; returns `501 GURU_TASK_UNSUPPORTED` for `CHAT`, `PROCESS_AUDIO`, and `GENERATE_EMBEDDING`.
