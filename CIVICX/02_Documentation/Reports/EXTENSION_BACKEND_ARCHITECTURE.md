# Extension Backend Architecture

- **Modular Monolith**: All 7 extensions live inside `com.janaseva.extensions` and `com.janaseva.api.ExtensionController`, sharing PostgreSQL (`foundation` schema), Redis, `BusinessAuditService`, `OutboxService`, and Spring Security (`Gateway` + `Access`).
- **Centralized AI Gateway**: `GuruAiTaskDispatcher` routes text intelligence tasks to `GuruGradioClient` (`Vidhit10/guru-jana-seva-api` `/predict`), enforces `AdversarialInputGuard` + PII masking, caches responses by SHA-256 for 5 minutes, and bounds concurrency with `Semaphore(2)`.
- **No Unnecessary Microservices or Extra Models**: Zero Python services or local weights added inside Render's 512 MiB container.
