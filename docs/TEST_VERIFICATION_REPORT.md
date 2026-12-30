# JANA SEVA 3.0 / GURU V3 — Test & Verification Report

## Automated Test Results (`.\mvnw.cmd -B -ntp clean verify`)
- **Surefire Unit Tests**: **37/37 passed** (`0` failures, `0` errors, `0` skipped)
  - Includes `IdentifiersTest` (3), `GmailApiClientTest` (7), `OtpUnitTest` (4), `DocumentSecurityTest` (3), `ClamAvClientTest` (2), `HumanKeysTest` (6), `PipelinePolicyTest` (3), `PhaseQRenderReadinessTest` (4), `EnvironmentGuardTest` (2), `CompatibilityTest` (2), `ErrorsTest` (1).
- **Failsafe Integration Tests (PostgreSQL 17 + Redis 7 Testcontainers)**: **92/92 passed** (`0` failures, `0` errors, `0` skipped)
  - Includes `FoundationIT` (26), `IdentityIT` (13), `AuthorizationIT` (13), `SessionIT` (12), `OtpIT` (4), `DefenceInDepthSecurityIT` (5), `FullAuthAndBusinessSecurityIT` (2), `WorkflowControllersIT` (4), `Module1FoundationIT` (3), `Module2To5IntakeAndDraftIT` (3), `Module6To8SeverityRoutingQueueIT` (1), `Module9To12WorkflowSlaIT` (1), `Module13To15ApplicationsDocumentsIT` (1), `Module16To18AiNotifyAnalyticsIT` (1), `ConventionalSearchAndGatewayIT` (2), `PhaseQConcurrency50IT` (1).
- **Total Backend Tests**: **129/129 passed** (`BUILD SUCCESS`).

## Code Coverage (JaCoCo `backend/target/site/jacoco/jacoco.xml`)
- **Line Coverage**: `2948 / 3544` (**83.18%**)
- **Branch Coverage**: `1140 / 1833` (**62.19%**)
- **Method Coverage**: `568 / 669` (**84.90%**)
- **Instruction Coverage**: `19596 / 23630` (**82.93%**)

## Concurrency / Load Test Measurements (`PhaseQConcurrency50IT`)
Measured against PostgreSQL 17 (`pgvector/pgvector:pg17`) and Redis 7 (`redis:7-alpine`) Testcontainers for concurrent grievance submission + routing + queue enqueue:
- **10 concurrent operations**: `105 ms` (`0` errors)
- **25 concurrent operations**: `166 ms` (`0` errors)
- **50 concurrent operations**: `285 ms` (`0` errors)

## Frontend Build & Secret Scan
- **Frontend Production Build (`npm run build`)**: Passed (`built in 602ms`, exit code `0`).
- **Docker Production Build (`docker build -t jana-no-oauth-check:latest backend`)**: Passed (`eclipse-temurin:21-jre-alpine`, `34/34` unit tests passed in build).
- **Secret Scan (`gitleaks dir`)**:
  - `backend/src` (`968.34 KB`): **0 leaks found**
  - `frontend/src` (`1.03 MB`): **0 leaks found**
