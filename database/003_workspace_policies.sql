BEGIN;
-- Runtime role must not own these tables or have BYPASSRLS.
-- Set erp.workspace_id transaction-locally only after server-side membership verification.
ALTER TABLE erp_private.snapshots FORCE ROW LEVEL SECURITY;
ALTER TABLE erp_private.audit_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS snapshot_workspace ON erp_private.snapshots;
CREATE POLICY snapshot_workspace ON erp_private.snapshots
 USING (workspace_id = nullif(current_setting('erp.workspace_id', true),''))
 WITH CHECK (workspace_id = nullif(current_setting('erp.workspace_id', true),''));
DROP POLICY IF EXISTS audit_workspace_read ON erp_private.audit_events;
CREATE POLICY audit_workspace_read ON erp_private.audit_events FOR SELECT
 USING (workspace_id = nullif(current_setting('erp.workspace_id', true),''));
DROP POLICY IF EXISTS audit_workspace_insert ON erp_private.audit_events;
CREATE POLICY audit_workspace_insert ON erp_private.audit_events FOR INSERT
 WITH CHECK (workspace_id = nullif(current_setting('erp.workspace_id', true),''));
COMMIT;
