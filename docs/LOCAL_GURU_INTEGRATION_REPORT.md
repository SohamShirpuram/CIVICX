# Local GURU AI Integration Report

## 1. Trained Model & Artifacts
- **Model Name & Architecture**: `Qwen/Qwen2.5-0.5B-Instruct` (`498,431,872` total params) + 4-bit QLoRA adapter (`4,399,104` trainable params = `0.8826%`, rank `8`, `lora_alpha=16`).
- **Training Completion Status**: **COMPLETE** (`3` epochs / `72` steps in `374.45s`, `train_loss=0.9903`, `eval_loss=0.6083`).
- **Artifact Location (Isolated Outside `CIVICX`)**: `C:\Projects\GURU_AI_TRAINING\exports\guru-qwen2.5-0.5b-lora` (`adapter_model.safetensors`: `17.64 MB`, `tokenizer.json`: `11.42 MB`, `adapter_config.json`, `guru_model_meta.json`, `SHA256SUMS.txt`).
- **Quantization**: 4-bit `nf4` double quantization (`bitsandbytes`) with `float16` compute dtype.

## 2. Supported Capabilities & Removed External Dependencies
- **Supported Locally (`http://127.0.0.1:8095`)**: `CLASSIFY_COMPLAINT`, `DETECT_LANGUAGE`, `RECOMMEND_DEPARTMENT`, `CLASSIFY_SEVERITY`, `SUMMARIZE_COMPLAINT`, `EXTRACT_COMPLAINT_FIELDS`, `IDENTIFY_MISSING_INFORMATION`, `CHAT`.
- **Unsupported (Disabled)**: `PROCESS_AUDIO`, `GENERATE_EMBEDDING`.
- **Removed External Runtime Dependencies**: Local `dev` profile ([application-dev.yml](file:///c:/Projects/CIVICX/backend/src/main/resources/application-dev.yml)) routes `jana.ai.base-url` and `jana.guru.chat-url` to `http://127.0.0.1:8095` with `GURU_AI_ENABLED=true`. `HF_TOKEN`, HF Spaces, ZeroGPU, Groq, Gemini, and OpenAI are not required or called locally (`HF_HUB_OFFLINE=1`, `TRANSFORMERS_OFFLINE=1`).

## 3. Local Service Architecture
- `React/Vite (localhost:5173)` → `Spring Boot (127.0.0.1:8080, dev profile)` → `Local GURU FastAPI (127.0.0.1:8095)` (RTX 3050 4-bit QLoRA, `asyncio.Semaphore(1)`).
- Spring Boot retains full control over authentication, RBAC, PostgreSQL (`15432`), Redis (`6379`), OCR (`tesseract` + `rapidocr-onnxruntime`), and complaint/application persistence.

## 4. Measured Hardware, Evaluation & Live E2E Results
- **Hardware**: NVIDIA GeForce RTX 3050 Laptop GPU (`4096 MiB` VRAM), `15.32 GB` RAM, AMD Ryzen 7 170, Windows 11.
- **GPU & RAM Usage**:
  - Training peak VRAM: `1526.4 MB` | Evaluation peak VRAM: `475.4 MB` | Inference idle VRAM: `453.1 MB`
  - System RAM during inference: `12.61–13.32 GB / 15.32 GB`
- **Offline Held-Out Evaluation (`test.jsonl`, `24` examples)**:
  - JSON Validity Rate: `100.0%` (`1.0`)
  - Language Detection Accuracy (EN/HI/MR): `100.0%` (`1.0`)
  - Department Accuracy: `15.4%` (`0.154`) | Severity Accuracy: `30.8%` (`0.308`)
  - Avg Latency: `6,762.8 ms`
- **Live E2E (`http://localhost:5173/api/v1/ai/classify`)**:
  - English (`en`, `10,791 ms`), Hindi (`hi`, `14,668 ms`), and Marathi (`mr`, `12,862 ms`) all returned valid JSON and mapped to NWMC master data (`local-guru-qlora`).

## 5. Remaining Limitations
- Department (`15.4%`) and severity (`30.8%`) accuracy from 3-epoch `0.5B` QLoRA on `192` synthetic examples is low; Spring Boot's deterministic `mapToMasterData` and policy defaults remain authoritative.
- Public document uploads remain disabled (`DOCUMENT_UPLOAD_ENABLED=false`) until ClamAV is enabled in production.

## 6. Secure Public Deployment Plan (Separate from Local Integration)
- **Never expose `127.0.0.1:8095` directly**. To connect Render (`guru-qyaw.onrender.com`) to a self-hosted GPU node:
  1. Place the inference service behind a **Cloudflare Tunnel** (`cloudflared`) or **WireGuard/Tailscale** private tunnel with TLS (`https://`).
  2. Enforce **HMAC-SHA256 / Bearer service token** verification + IP/tunnel allowlist + rate limiting on `/analyze` and `/chat`.
  3. Set `GURU_AI_URL` and `GURU_CHAT_URL` in Render to the authenticated HTTPS tunnel endpoint.
