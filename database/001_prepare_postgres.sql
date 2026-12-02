BEGIN;
CREATE SCHEMA IF NOT EXISTS erp_private;
REVOKE ALL ON SCHEMA erp_private FROM PUBLIC;
CREATE TABLE IF NOT EXISTS erp_private.snapshots (
  workspace_id text PRIMARY KEY,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS erp_private.audit_events (
  id text PRIMARY KEY,
  workspace_id text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_id text NOT NULL,
  actor_role text NOT NULL,
  method text NOT NULL,
  path text NOT NULL,
  status integer NOT NULL CHECK (status BETWEEN 100 AND 599)
);
CREATE INDEX IF NOT EXISTS audit_workspace_time_idx ON erp_private.audit_events(workspace_id, occurred_at DESC);
ALTER TABLE erp_private.snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_private.audit_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA erp_private FROM PUBLIC;
COMMIT;
