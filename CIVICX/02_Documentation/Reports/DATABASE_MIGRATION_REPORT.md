# Database Migration Report

- **Migrations Applied**: `V1` through `V24__hackfusion_seven_extensions.sql` (verified via Flyway on Testcontainers PostgreSQL 17).
- **V24 Tables Added (schema `foundation`)**:
  - `policy_snapshots` (unique partial index `policy_snapshots_one_active`)
  - `incident_groups`, `incident_grievance_links`, `department_work_orders`, `work_order_dependencies`, `work_order_transfers`
  - `evidence_capture_sessions`, `resolution_evidence_metadata`
  - `submission_idempotency` (`UNIQUE (actor_scope, client_submission_id)`)
  - `sla_escalations` (`UNIQUE (grievance_id, level)`)
- **Least Privilege**: Granted `SELECT, INSERT, UPDATE` (no `DELETE`) on all `V24` tables to `municipal_app`. Existing `V1–V23` migrations and production data untouched.
