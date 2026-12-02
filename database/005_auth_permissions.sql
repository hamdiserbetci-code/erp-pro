BEGIN;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='erp_auth_runtime') THEN CREATE ROLE erp_auth_runtime NOLOGIN NOBYPASSRLS; END IF;
END $$;
GRANT USAGE ON SCHEMA erp_private TO erp_auth_runtime;
GRANT SELECT (id,username,password_hash,password_salt,disabled) ON erp_private.users TO erp_auth_runtime;
GRANT SELECT (token_hash,revoked_at), INSERT (token_hash,user_id,expires_at), UPDATE (revoked_at) ON erp_private.sessions TO erp_auth_runtime;
CREATE POLICY auth_user_read ON erp_private.users FOR SELECT TO erp_auth_runtime USING (true);
CREATE POLICY auth_session_read ON erp_private.sessions FOR SELECT TO erp_auth_runtime USING (true);
CREATE POLICY auth_session_insert ON erp_private.sessions FOR INSERT TO erp_auth_runtime WITH CHECK (true);
CREATE POLICY auth_session_revoke ON erp_private.sessions FOR UPDATE TO erp_auth_runtime USING (true) WITH CHECK (true);
COMMIT;
