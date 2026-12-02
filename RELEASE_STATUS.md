# ERP PRO release candidate — 2026-12-03

Branch: ui-revamp-step1. Production clearance: pending staging acceptance and owner approval.

## Integrated scope

The existing Node.js, JavaScript, SQLite and opt-in PostgreSQL architecture is retained. The main application combines finance, commercial operations, projects, tax/SGK deadline tracking, personnel, attendance, imported payroll, project employer costs and financial review.

Personnel cards and attendance are editable and persistent. Payroll CSV files have validated previews/import, corrections, project summaries and exports. Imported values are retained; statutory calculations and automatic payroll journal entries are not invented. HR data is restricted to admin/accountant roles.

Mali Denetim combines finance horizons, due-date alerts, period sales/purchase rankings, trial-balance/related-party findings, lifetime project journal costs and payroll reconciliation. Missing and invalid data are explicit; unknown opening cash stays unknown. Payroll is not added again to journal expenses. Trial-balance imports are read-only session analyses.

Native XLSX exports use typed amounts, inline text, styled headers, frozen rows, filters and column widths. HR includes separate payroll, personnel, attendance and project-cost sheets. Audit exports include all rows; the screen limits tables to 100 rows. PDF reports print the report data rather than placeholder pages.

Opt-in company selection uses existing PostgreSQL membership, authentication and revision APIs. Firm changes clear previews/editors and block on unsaved changes. Tokens and firm selection use session storage. Default SQLite installations are not automatically migrated. Legacy user administration/audit screens remain outside workspace mode; identity provisioning uses the existing database administration path.

ERP PRO branding, consistent controls, keyboard focus and accessible status/error messages complement the existing interface.

## Integrity and security

- Opening or navigating the application no longer seeds, cleans demonstration-like IDs, generates journals, or saves financial records automatically. Demo reset is disabled.
- Full SQLite snapshots preserve fields absent from legacy relational columns. Transactions contain no asynchronous file operation; secondary JSON mirrors use atomic rename.
- Corrupt/unreadable JSON is preserved; only missing files are initialized. Multi-process JSON locking is not provided.
- Legacy writes require ETags, reject stale revisions, serialize within the process, and report failed saves.
- Staff/manager roles cannot write legacy snapshots. HR data is omitted from non-accounting snapshots, including workspace viewers. HR validates employees, dates, duplicates, amounts and project references, and rejects unsupported sensitive fields.
- New SQLite installations require an explicit administrator password of at least 12 characters. Existing passwords are unchanged. Production cookies are secure. Login attempts, credential/body sizes and request times are bounded.
- Same-origin checks, private API caching, response security headers and generic internal errors are in place.
- PostgreSQL updates and their authenticated-actor audit event share one transaction. Audit failure rolls back the update; stale writes create no successful-write event.
- Files being read during a firm/user change cannot later populate another firm's preview.

## Verification

Original suite: 63 tests. Current local suite: 83 passing tests, plus syntax checks.

GitHub CI has passed the expanded suite and real PostgreSQL RLS, runtime-store, identity and authentication integration checks. Chromium has passed login/navigation for all 20 current modules, HR persistence/import/export, read-only audit imports, related-party findings, actual XLSX/PDF generation and workbook ZIP/XML validation.

Main-UI company contract tests cover authenticated selection, scoped saving, viewer access, cross-firm UI isolation and unsaved edits. These use synthetic HTTP fixtures; PostgreSQL is independently integration-tested. Combined deployment acceptance is still required.

Desktop/mobile screenshots, workbooks, PDFs and JSON summaries are available in GitHub Actions artifacts named erp-browser-results. All use synthetic data.

A local synthetic test with 10,000 plans and 10,000 commercial rows took about 69 ms for reporting and 66 ms for a 1.58 MB XLSX file, with about 16 MB heap. This is not a staging load test or a live-workload guarantee.

The final hardening commit must have green checks before staging acceptance. These tests do not replace acceptance of every existing transaction workflow.

## Remaining release gates

1. Identify and connect a separate staging target. Render and Vercel configurations both exist; neither has been assumed to be staging. No deployment has been made.
2. Configure isolated persistence and least-privilege credentials in the hosting provider's secret settings, never committed files or chat messages.
3. Accept the deployment with synthetic data: real company login/isolation, existing transaction workflows, tax/SGK tasks, payroll reconciliation, exports, recovery procedures, ingress controls and load checks.
4. Obtain owner approval before main merge or live deployment.

No live database was connected, no real financial records were modified/deleted, no main merge occurred and no production deployment occurred.

## Staging setup

SQLite: separate data directory, one Node process, persistent disk, Node 22.13+ (Node 24 used for local/browser checks), explicit initial ADMIN_PASSWORD of at least 12 characters. Configure HTTPS when NODE_ENV=production so secure cookies work.

PostgreSQL: configure DATABASE_URL, IDENTITY_DATABASE_URL and AUTH_DATABASE_URL with the existing least-privilege roles. Enable both ERP_WORKSPACE_API=1 and ERP_WORKSPACE_UI=1. Apply migrations only to the isolated staging database. Default installations retain the existing SQLite path.

Vercel temporary JSON storage must not be the durable financial system of record. Verify backup/recovery against the chosen persistent staging backend before approval.

Validation commands: npm test; node tests/performance.mjs; node --check app.js; node --check server.js. Browser/PostgreSQL evidence is produced by GitHub Actions.
