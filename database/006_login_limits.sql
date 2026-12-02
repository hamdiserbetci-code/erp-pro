BEGIN;
CREATE TABLE IF NOT EXISTS erp_private.login_limits(bucket text PRIMARY KEY,window_start timestamptz NOT NULL,attempts integer NOT NULL CHECK(attempts>0));
ALTER TABLE erp_private.login_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON erp_private.login_limits FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON erp_private.login_limits TO erp_auth_runtime;
CREATE POLICY auth_limit_access ON erp_private.login_limits FOR ALL TO erp_auth_runtime USING(true) WITH CHECK(true);
COMMIT;
