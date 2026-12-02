\set ON_ERROR_STOP on
BEGIN;
SET LOCAL ROLE erp_snapshot_runtime;
SELECT set_config('erp.workspace_id','etm-test',true);
INSERT INTO erp_private.snapshots(workspace_id,payload) VALUES ('etm-test','{"company":"ETM"}');
SELECT set_config('erp.workspace_id','binyapi-test',true);
INSERT INTO erp_private.snapshots(workspace_id,payload) VALUES ('binyapi-test','{"company":"BINYAPI"}');
DO $$ BEGIN
 IF (SELECT count(*) FROM erp_private.snapshots) <> 1 THEN RAISE EXCEPTION 'Workspace visibility failed'; END IF;
 IF EXISTS(SELECT 1 FROM erp_private.snapshots WHERE workspace_id='etm-test') THEN RAISE EXCEPTION 'Cross-workspace read'; END IF;
 UPDATE erp_private.snapshots SET payload='{}' WHERE workspace_id='etm-test';
 IF FOUND THEN RAISE EXCEPTION 'Cross-workspace update'; END IF;
 BEGIN
 INSERT INTO erp_private.snapshots(workspace_id,payload) VALUES ('unauthorized-test','{}');
 RAISE EXCEPTION 'Cross-workspace insert accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;
SELECT set_config('erp.workspace_id','',true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM erp_private.snapshots) THEN RAISE EXCEPTION 'Missing scope exposed data'; END IF;
END $$;
ROLLBACK;
