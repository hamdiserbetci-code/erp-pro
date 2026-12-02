BEGIN;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='erp_snapshot_runtime') THEN CREATE ROLE erp_snapshot_runtime NOLOGIN NOBYPASSRLS; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='erp_identity_reader') THEN CREATE ROLE erp_identity_reader NOLOGIN NOBYPASSRLS; END IF;
END $$;
GRANT USAGE ON SCHEMA erp_private TO erp_snapshot_runtime,erp_identity_reader;
GRANT SELECT,INSERT,UPDATE ON erp_private.snapshots TO erp_snapshot_runtime;
GRANT SELECT,INSERT ON erp_private.audit_events TO erp_snapshot_runtime;
GRANT SELECT (id,disabled) ON erp_private.users TO erp_identity_reader;
GRANT SELECT ON erp_private.memberships,erp_private.sessions TO erp_identity_reader;
DROP POLICY IF EXISTS identity_user_read ON erp_private.users;
CREATE POLICY identity_user_read ON erp_private.users FOR SELECT TO erp_identity_reader USING (true);
DROP POLICY IF EXISTS identity_membership_read ON erp_private.memberships;
CREATE POLICY identity_membership_read ON erp_private.memberships FOR SELECT TO erp_identity_reader USING (true);
DROP POLICY IF EXISTS identity_session_read ON erp_private.sessions;
CREATE POLICY identity_session_read ON erp_private.sessions FOR SELECT TO erp_identity_reader USING (true);
COMMIT;
