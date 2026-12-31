-- Direct citizen registration without OTP dependency.
-- Preserves existing records and historical otp_audit_events; never marks unverified emails as verified.
CREATE OR REPLACE FUNCTION foundation.get_user_password_hash(p_email varchar)
RETURNS TABLE(user_id uuid, status varchar, credential_version bigint, password_hash varchar)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, foundation AS $$
    SELECT u.id, u.status, u.credential_version, c.password_hash
    FROM foundation.user_contacts uc
    JOIN foundation.users u ON u.id = uc.user_id
    JOIN foundation.user_credentials c ON c.user_id = u.id
    WHERE uc.kind = 'EMAIL'
      AND uc.identifier = p_email
      AND u.status IN ('ACTIVE', 'PENDING_ACTIVATION')
    ORDER BY (u.status = 'ACTIVE') DESC, (uc.verified_at IS NOT NULL) DESC, u.created_at ASC
    LIMIT 1;
$$;
REVOKE ALL ON FUNCTION foundation.get_user_password_hash(varchar) FROM PUBLIC;

DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'municipal_app') THEN
        GRANT EXECUTE ON FUNCTION foundation.get_user_password_hash(varchar) TO municipal_app;
    END IF;
END;
$$;
