SET LOCAL search_path = pg_catalog, foundation;

-- Extension 01: Versioned Live Policy Lifecycle
CREATE TABLE IF NOT EXISTS foundation.policy_snapshots (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    version_label varchar(64) NOT NULL,
    revision_number int NOT NULL DEFAULT 1 CHECK (revision_number >= 1),
    status varchar(24) NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT','VALIDATED','APPROVED','ACTIVE','SUPERSEDED')),
    active boolean NOT NULL DEFAULT false,
    content_sha256 varchar(64) NOT NULL,
    rules_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    migration_rules_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    correction_reason varchar(500),
    supersedes_id uuid REFERENCES foundation.policy_snapshots(id) ON DELETE RESTRICT,
    created_by uuid REFERENCES foundation.users(id) ON DELETE RESTRICT,
    approved_by uuid REFERENCES foundation.users(id) ON DELETE RESTRICT,
    activated_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    UNIQUE (version_label, revision_number)
);
CREATE UNIQUE INDEX IF NOT EXISTS policy_snapshots_one_active
    ON foundation.policy_snapshots(active) WHERE active = true;

-- Extension 03: Incident Groups, Department Work Orders, Dependencies & Hand-off Loop Prevention
CREATE TABLE IF NOT EXISTS foundation.incident_groups (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    municipality_id uuid NOT NULL REFERENCES foundation.municipalities(id) ON DELETE RESTRICT,
    title varchar(200) NOT NULL,
    category_id uuid REFERENCES foundation.complaint_categories(id) ON DELETE RESTRICT,
    ward_id uuid REFERENCES foundation.wards(id) ON DELETE RESTRICT,
    status varchar(32) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','COORDINATING','RESOLVED','CLOSED')),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE TABLE IF NOT EXISTS foundation.incident_grievance_links (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id uuid NOT NULL REFERENCES foundation.incident_groups(id) ON DELETE RESTRICT,
    grievance_id uuid NOT NULL REFERENCES foundation.grievances(id) ON DELETE RESTRICT,
    link_type varchar(32) NOT NULL CHECK (link_type IN ('DUPLICATE_REPORT','CONNECTED_INCIDENT','UNCERTAIN')),
    confidence double precision,
    reviewed_by uuid REFERENCES foundation.users(id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    UNIQUE (incident_id, grievance_id)
);

CREATE TABLE IF NOT EXISTS foundation.department_work_orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id uuid REFERENCES foundation.incident_groups(id) ON DELETE RESTRICT,
    grievance_id uuid NOT NULL REFERENCES foundation.grievances(id) ON DELETE RESTRICT,
    department_id uuid NOT NULL REFERENCES foundation.departments(id) ON DELETE RESTRICT,
    assigned_officer_id uuid REFERENCES foundation.officer_profiles(id) ON DELETE RESTRICT,
    status varchar(32) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING','BLOCKED','IN_PROGRESS','COMPLETED','ESCALATED')),
    severity varchar(16) NOT NULL DEFAULT 'MODERATE'
        CHECK (severity IN ('MINOR','MODERATE','MAJOR','CRITICAL')),
    transfer_count int NOT NULL DEFAULT 0 CHECK (transfer_count >= 0),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    updated_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE TABLE IF NOT EXISTS foundation.work_order_dependencies (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    work_order_id uuid NOT NULL REFERENCES foundation.department_work_orders(id) ON DELETE RESTRICT,
    depends_on_work_order_id uuid NOT NULL REFERENCES foundation.department_work_orders(id) ON DELETE RESTRICT,
    CHECK (work_order_id <> depends_on_work_order_id),
    UNIQUE (work_order_id, depends_on_work_order_id)
);

CREATE TABLE IF NOT EXISTS foundation.work_order_transfers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    work_order_id uuid NOT NULL REFERENCES foundation.department_work_orders(id) ON DELETE RESTRICT,
    from_department_id uuid NOT NULL REFERENCES foundation.departments(id) ON DELETE RESTRICT,
    to_department_id uuid NOT NULL REFERENCES foundation.departments(id) ON DELETE RESTRICT,
    requested_by uuid NOT NULL REFERENCES foundation.users(id) ON DELETE RESTRICT,
    reason varchar(512) NOT NULL CHECK (btrim(reason) <> ''),
    status varchar(24) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING','ACCEPTED','REJECTED','ESCALATED')),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

-- Extension 04: Field Evidence Capture Sessions & Citizen Satisfaction
CREATE TABLE IF NOT EXISTS foundation.evidence_capture_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    grievance_id uuid NOT NULL REFERENCES foundation.grievances(id) ON DELETE RESTRICT,
    work_order_id uuid REFERENCES foundation.department_work_orders(id) ON DELETE RESTRICT,
    officer_id uuid NOT NULL REFERENCES foundation.users(id) ON DELETE RESTRICT,
    nonce varchar(64) NOT NULL UNIQUE,
    status varchar(16) NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('ISSUED','USED','EXPIRED')),
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE TABLE IF NOT EXISTS foundation.resolution_evidence_metadata (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    grievance_id uuid NOT NULL REFERENCES foundation.grievances(id) ON DELETE RESTRICT,
    capture_session_id uuid NOT NULL UNIQUE REFERENCES foundation.evidence_capture_sessions(id) ON DELETE RESTRICT,
    officer_id uuid NOT NULL REFERENCES foundation.users(id) ON DELETE RESTRICT,
    sha256 varchar(64) NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
    media_type varchar(64) NOT NULL,
    size_bytes bigint NOT NULL CHECK (size_bytes >= 0),
    duration_sec int CHECK (duration_sec IS NULL OR duration_sec >= 0),
    latitude double precision,
    longitude double precision,
    accuracy_m double precision,
    client_captured_at timestamptz,
    server_received_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    verification_flag varchar(32) NOT NULL DEFAULT 'VERIFIED_METADATA'
        CHECK (verification_flag IN ('VERIFIED_METADATA','GPS_MISMATCH_REVIEW','LOW_ACCURACY_REVIEW')),
    citizen_verdict varchar(24) NOT NULL DEFAULT 'PENDING'
        CHECK (citizen_verdict IN ('PENDING','SATISFIED','DISSATISFIED','NON_RESPONSE')),
    citizen_dispute_reason varchar(512),
    citizen_responded_at timestamptz
);

-- Extension 05: Offline-First Idempotent Submission Records
CREATE TABLE IF NOT EXISTS foundation.submission_idempotency (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_scope varchar(128) NOT NULL,
    client_submission_id varchar(128) NOT NULL,
    payload_hash varchar(64) NOT NULL,
    grievance_id uuid NOT NULL REFERENCES foundation.grievances(id) ON DELETE RESTRICT,
    public_ref varchar(32) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    UNIQUE (actor_scope, client_submission_id)
);

-- Extension 07: Multi-Level SLA Escalation Hierarchy & Acknowledgements
CREATE TABLE IF NOT EXISTS foundation.sla_escalations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    grievance_id uuid NOT NULL REFERENCES foundation.grievances(id) ON DELETE RESTRICT,
    level int NOT NULL CHECK (level BETWEEN 1 AND 4),
    target_role varchar(32) NOT NULL,
    acknowledged_by uuid REFERENCES foundation.users(id) ON DELETE RESTRICT,
    acknowledged_at timestamptz,
    breached boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    UNIQUE (grievance_id, level)
);

DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'municipal_app') THEN
        GRANT SELECT, INSERT, UPDATE ON
            foundation.policy_snapshots,
            foundation.incident_groups,
            foundation.incident_grievance_links,
            foundation.department_work_orders,
            foundation.work_order_dependencies,
            foundation.work_order_transfers,
            foundation.evidence_capture_sessions,
            foundation.resolution_evidence_metadata,
            foundation.submission_idempotency,
            foundation.sla_escalations
        TO municipal_app;
    END IF;
END;
$$;
