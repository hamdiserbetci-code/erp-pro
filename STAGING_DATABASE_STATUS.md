# Isolated ERP PRO database status — 2026-12-03

## Confirmed destination
- Vercel project: erp-pro-staging (separate from etm-panel).
- Test deployment: https://erp-pro-staging.vercel.app/
- Database resource: erp-pro-staging-db.
- Provider: Neon, Free plan, Washington DC (iad1).
- Provider project ID: little-heart-30729381.
- Vercel storage resource: store_2I737p3uvdcdOpIL.
- Existing live Supabase was not accessed or changed.

## Completed
The database was confirmed empty before setup. Existing ERP migrations 001–006 were applied to the new database as one atomic DO block because the dashboard uses prepared statements and rejects multi-command batches.

Seven tables exist in erp_private: snapshots, audit_events, users, workspaces, memberships, sessions, login_limits. Row security is enabled on all seven, with forced row security on snapshots and audit_events. Three restricted NOLOGIN group roles exist: erp_snapshot_runtime, erp_identity_reader, erp_auth_runtime.

Two empty workspaces were created: test-etm (ETM - Test) and test-binyapi (BINYAPI - Test). Both snapshots are revision 1 with empty financial and HR collections. No real records were copied.

Actual PostgreSQL isolation verification passed: the erp_snapshot_runtime role sees one snapshot under each authorized company context and zero under an unknown company context. The owner was temporarily granted SET permission solely for this test; SET permission was restored to false afterward. The SQL dashboard is back in read-only mode.

## Still required before application persistence is enabled
- Connect the Neon capability to provision dedicated restricted LOGIN roles/connection strings without sharing passwords in chat.
- Set DATABASE_URL, IDENTITY_DATABASE_URL and AUTH_DATABASE_URL to the appropriate restricted connections. The Marketplace-created DATABASE_URL initially uses the database owner; do not treat it as the final least-privilege runtime connection.
- Create a persistent test administrator and memberships for the two test workspaces. No persistent user has been seeded yet.
- Enable ERP_WORKSPACE_API=1 and ERP_WORKSPACE_UI=1 only in the isolated test project, then redeploy.
- Verify login, cross-company isolation, saving, reload and a subsequent redeploy with synthetic records.
- Update the test notice only after persistence has actually been verified.

The database is linked to the Vercel project, but the application has NOT yet been switched from temporary JSON storage to these persistent workspace APIs. Existing staging-page records must still be treated as temporary until that switch is completed.
