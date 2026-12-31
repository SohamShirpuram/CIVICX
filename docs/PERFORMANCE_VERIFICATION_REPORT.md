# Performance Verification Report

- **Render 512 MiB Free Tier Compatibility**:
  - `Dockerfile` uses `eclipse-temurin:21-jre-alpine`, non-root user (`10001`), and `entrypoint.sh` (`-XX:MaxRAMPercentage=48 -XX:ActiveProcessorCount=2`).
  - Docker image `guru-backend-check:latest` built cleanly (`40/40` unit tests passed inside build).
  - **Live 512 MiB Container Runtime Verification** (`docker run --memory=512m --memory-swap=512m`): `GET /actuator/health` → `UP` (`True`), measured memory usage **`315.7MiB / 512MiB (61.65%)`**.
- **Concurrency & Resilience**:
  - `PhaseQConcurrency50IT` verified 50-thread concurrency on grievance queue operations.
  - `GuruAiTaskDispatcher` bounds remote AI concurrency (`Semaphore(2)`), caches identical normalized complaints for 5 minutes (max 100 entries), and never holds DB transactions open during remote Gradio SSE calls.
  - `SlaEscalationService` processes overdue/escalated records in bounded batches of `50` with `FOR UPDATE OF s SKIP LOCKED`, startup catch-up (`ApplicationReadyEvent`), and `@Scheduled(fixedDelay = 300_000)`.
- **Remote AI Latency**: Live latency measurement remains **EXTERNAL-BLOCKED** until `HF_TOKEN` is provided for `Vidhit10/guru-jana-seva-api`.
