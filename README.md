# jana-seva
Public Portal


CIVICX/
├── 01_Source_Code/
│   ├── Frontend/          (React 19 + Vite source, public assets, netlify.toml — no node_modules/dist)
│   ├── Backend/           (Java 21 + Spring Boot 4.2.1 source, pom.xml, Dockerfile, entrypoint.sh — no target/.local)
│   ├── Database/          (Flyway migrations V1 through V24)
│   └── Other_Files/       (compose.yaml, netlify.toml, .env.example, local.ps1, ocr-service/)
├── 02_Documentation/
│   ├── README.md
│   ├── Project_Overview.pdf
│   ├── Architecture_Diagram.png
│   └── Reports/           (all architecture, security, AI, extension, and deployment reports)
├── 03_Demo/
│   └── Screenshots/       (ready for your demo screenshots)
├── 04_Test_Cases/
│   ├── Test_Cases.pdf
│   ├── Backend_Tests/     (all JUnit & Testcontainers integration test suites)
│   └── Sample_Test_Data/
├── 05_Presentation/
│   └── Project_Presentation.pptx
└── 06_Setup_Instructions/
    ├── Installation_Guide.md
    ├── Requirements.txt
    └── Environment_Configuration.md

    
## Jana Seva 3.0 · GURU V3 foundation

Step 1 provides a default-deny Java 21 backend. Only GET /actuator/health is public. No login or AI inference is implemented.

- [Windows setup and configuration](docs/setup.md)
- [Architecture and Boot 4 decision](docs/architecture.md)
- [GURU and Hugging Face governance](docs/guru.md)
- [Verification and limitations](docs/step-1-verification.md)

## Step 1 acceptance

Use the [authoritative specification](docs/GURU-V3-STEP1-FULL.md) and its [identical master copy](docs/step-1-master-prompt.md). Run `cd backend` then `.\mvnw.cmd clean verify` with Docker running. Integration tests create isolated stores. The [local report](docs/step-1-verification.md) distinguishes tested controls from future contracts.

## Step 2 · Identity persistence

Read the [identity model](docs/identity-architecture.md), [schema reference](docs/identity-tables.md) and [verification](docs/step-2-verification.md). Startup applies V2–V4 after V1. Keep the migration owner separate from the runtime role. No authentication endpoint or account is provisioned.

## Step 3 · Internal authorization

See the [permission matrix and integration contract](docs/authorization.md) and [verification report](docs/step-3-verification.md). V5 adds vocabulary and restricted policy reads. No role mappings or production sign-in are enabled. Only the existing GET health check is public.
