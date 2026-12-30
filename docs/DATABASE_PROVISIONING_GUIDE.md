# Database Provisioning Guide (PostgreSQL 17/18 + pgvector)

## 1. Migration vs Runtime Identity Separation
- **Migration User (`JANA_MIGRATION_USER`):** Database owner / migration role (e.g., `backend_database_dv6f_user` on Render or `municipal_migration` locally). Runs Flyway migrations `V1`–`V18` under schema `foundation`.
- **Runtime User (`JANA_DB_USER`):** `municipal_app` (least-privilege application user: `LOGIN`, `NOSUPERUSER`, `NOCREATEROLE`, `NOCREATEDB`, `NOBYPASSRLS`).

## 2. Extension & Schema Prerequisites (`pg_trgm`, `pgvector`, `foundation`)
Flyway `V18__hybrid_search_pgvector_rag.sql` uses `pg_trgm` and `vector` (`pgvector`, `vector(384)` with HNSW `vector_cosine_ops` index `idx_grievances_embedding_hnsw`). Because `REVOKE CREATE ON SCHEMA public FROM PUBLIC` is enforced, verify/create these extensions as the database owner/superuser **before** starting the application:
```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;
```
If `foundation` is pre-created before the first Flyway run, ensure the migration user (`JANA_MIGRATION_USER`) owns or has `CREATE` privilege on `foundation` so Flyway can create `foundation.flyway_schema_history` and execute `V1`–`V18`.

## 3. Manual Provisioning Steps on Render PostgreSQL (Before First Backend Startup)
Connect to the database (`backend_database_dv6f`) as the migration user (`backend_database_dv6f_user`) **before** starting the backend so that Flyway's conditional `IF EXISTS (SELECT FROM pg_roles WHERE rolname='municipal_app')` blocks in `V2`–`V18` apply all exact table-, column-, sequence-, and function-level grants automatically:
```sql
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'municipal_app') THEN
        CREATE ROLE municipal_app WITH LOGIN PASSWORD '<STRONG_GENERATED_PASSWORD>';
    END IF;
END $$;

REVOKE ALL ON SCHEMA foundation FROM PUBLIC;
GRANT USAGE ON SCHEMA foundation TO municipal_app;
```
Do **not** run `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES` or broad `ALTER DEFAULT PRIVILEGES` — doing so would bypass `V4` (pending-only `users` inserts), `V5` (hidden `service_accounts.secret_digest`), `V6` (restricted `user_sessions` column updates), and append-only audit protections.

## 4. Post-Migration Append-Only Audit Verification
After Flyway `V1`–`V18` complete, verify (and if needed, explicitly enforce) that `municipal_app` has no `UPDATE`, `DELETE`, or `TRUNCATE` privileges on protected audit/history tables:
```sql
REVOKE UPDATE, DELETE, TRUNCATE ON
    foundation.account_status_history,
    foundation.login_history,
    foundation.security_events,
    foundation.otp_audit_events,
    foundation.business_audit_events,
    foundation.grievance_history,
    foundation.application_history,
    foundation.document_access_audit,
    foundation.security_detections,
    foundation.audit_chain
FROM municipal_app;
```
Then set `JANA_DB_PASSWORD` in the Render dashboard (`sync: false`).

## 5. Verified Production JDBC SSL Configuration
Verified against Render PostgreSQL 18.7 inside the production Alpine JRE 21 container using the **external** Render PostgreSQL hostname (`dpg-...-a.<region>-postgres.render.com`):
- `sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory&connectTimeout=4&socketTimeout=10`
- Both `spring.datasource.url` and `spring.flyway.url` in [application-prod.yml](file:///C:/Projects/GURU/backend/src/main/resources/application-prod.yml) enforce this exact configuration using Java 21's default `cacerts` truststore without disabling certificate-chain or hostname verification.
