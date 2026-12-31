SET LOCAL search_path = pg_catalog, foundation;

ALTER TABLE foundation.departments
    ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS description varchar(256);

DO $$
DECLARE
    c record;
BEGIN
    FOR c IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'foundation.roles'::regclass
          AND contype = 'c'
    LOOP
        EXECUTE format('ALTER TABLE foundation.roles DROP CONSTRAINT %I', c.conname);
    END LOOP;
END;
$$;

ALTER TABLE foundation.roles
    ADD CONSTRAINT roles_code_check CHECK (code IN (
        'CITIZEN','OFFICER','SECTION_HEAD','DEPARTMENT_HEAD',
        'MUNICIPAL_ADMIN','SECURITY_ADMIN','SUPER_ADMIN','COLLECTOR'
    )),
    ADD CONSTRAINT roles_code_scope_check CHECK ((code, scope) IN (
        ('CITIZEN','SELF'), ('OFFICER','SECTION'), ('SECTION_HEAD','SECTION'),
        ('DEPARTMENT_HEAD','DEPARTMENT'), ('MUNICIPAL_ADMIN','MUNICIPAL'),
        ('SECURITY_ADMIN','MUNICIPAL'), ('SUPER_ADMIN','GLOBAL'), ('COLLECTOR','MUNICIPAL')
    ));

INSERT INTO foundation.roles (id, code, scope)
VALUES ('80000000-0000-4000-8000-000000000099'::uuid, 'COLLECTOR', 'MUNICIPAL')
ON CONFLICT (code) DO NOTHING;

CREATE OR REPLACE FUNCTION foundation.is_privileged_user(p_user_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, foundation AS $$
    SELECT EXISTS (
        SELECT 1 FROM foundation.user_role_assignments g
        JOIN foundation.roles r ON r.id = g.role_id
        WHERE g.user_id = p_user_id
          AND r.code IN ('OFFICER','SECTION_HEAD','DEPARTMENT_HEAD','MUNICIPAL_ADMIN','SECURITY_ADMIN','SUPER_ADMIN','COLLECTOR')
    );
$$;
REVOKE ALL ON FUNCTION foundation.is_privileged_user(uuid) FROM PUBLIC;

DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'municipal_app') THEN
        GRANT EXECUTE ON FUNCTION foundation.is_privileged_user(uuid) TO municipal_app;
        GRANT INSERT, UPDATE ON foundation.departments TO municipal_app;
    END IF;
END;
$$;
