# ERP PRO release status — 2026-12-03

Branch: `ui-revamp-step1`. Status: **not cleared for production**.

## Completed safety package

- Loading the application no longer seeds, removes demonstration-like records, generates accounting journals, or saves automatically.
- The persisted full SQLite snapshot is authoritative. Fields outside legacy SQL columns, including cash boxes and future module fields, survive reads.
- SQLite commits complete without asynchronous work inside the transaction. The secondary JSON mirror uses an atomic rename; mirror failure does not invalidate a committed SQLite transaction.
- Corrupt or unreadable JSON files are preserved. Only missing files are initialized. JSON writes use a temporary file and atomic rename.
- Legacy snapshot writes require an existing ETag (`If-Match`); stale writes fail with 412, missing revisions with 428. Mutations are serialized within one process. This does not provide a cross-process lock for the JSON backend.
- Staff and manager accounts cannot write the legacy snapshot; admin and accountant roles can. Existing PostgreSQL workspace membership checks remain in place.
- Failed loads cannot restore a shared browser cache over server data. Failed saves are displayed. Successful-save messages are suppressed when saving fails.
- CSV exports include a UTF-8 BOM and neutralize spreadsheet formulas in text cells.
- New SQLite installations require an explicitly configured administrator password of at least 12 characters. Existing passwords are not changed.
- Same-origin checks, private API caching, response security headers, bounded request bodies, and generic internal errors were added.

## Validation

Baseline: 63 passing tests; after the safety package: 67 passing tests locally and in GitHub CI for the safety package; 73 local tests after HR integration, also passed in CI with the complete HR browser round trip. Existing PostgreSQL isolation, runtime-store, identity and authentication integration jobs also passed in GitHub CI. Safety tests exercise the real request handler with synthetic temporary SQLite data and mocked HTTP streams, without connecting to any production database. Coverage includes full snapshot round trips, concurrent stale writes, read-only roles, malformed bodies, cross-origin rejection, preservation of demo-like IDs, CSV injection, and corrupt JSON preservation.

The host blocks loopback TCP connections (`EACCES`). The isolated server started successfully, but the browser could not reach it (`ERR_CONNECTION_TIMED_OUT`). Browser validation has **not** passed locally. The initial 18-module browser smoke passed in GitHub CI on Ubuntu 24.04. A separate GitHub browser workflow now runs synthetic login, all existing module navigation, navigation snapshot preservation, backup access and JSON export checks with screenshots; its result must be reviewed separately. Git clone also failed because the host could not resolve github.com; source reads and branch commits use the connected GitHub API.

## Remaining release gates

- Complete review of all historical changes and remaining module integration. Personnel/attendance/payroll are integrated into the main menu for admin/accountant roles with persistent cards, editable attendance, CSV payroll preview/import, payroll corrections and exports. HR fields are validated server-side and omitted from other roles snapshot responses. The expanded browser workflow must confirm the complete HR round trip. The main application now supports opt-in PostgreSQL workspace login, firm selection and workspace-scoped saving. Unified management reporting is now integrated in the main menu. Actual staging acceptance remains outstanding.
- Verify multi-company membership, workspace switching, data separation, and role access against an isolated PostgreSQL staging database.
- Validate the new native XLSX reports and printable PDF layouts in the expanded browser workflow. Excel exports now use typed OOXML cells, frozen headers and filters; HR includes separate payroll, personnel, attendance and project-cost sheets. PDF output uses browser printing.
- Run real browser workflows for all modules, responsive layouts, saving failures and report exports.
- Complete security, load/performance and accounting reconciliation checks in staging.
- Confirm persistent staging storage and deployment configuration. Vercel's temporary JSON storage must not be used as the durable financial system of record.
- Production/main merge requires the owner's final approval. No main merge or production deployment is authorized by this package.

## Staging setup prerequisites

Use a separate data directory and synthetic data; do not copy live financial or employee records. Use a single Node process for SQLite, persistent disk, Node 22.13+ (Node 24 used for local validation), and set `ADMIN_PASSWORD` before first startup. Configure HTTPS for production-mode secure cookies. Existing Render configuration needs that initialization secret supplied separately; never commit it.

For PostgreSQL workspace validation, configure separate runtime credentials for `DATABASE_URL`, `IDENTITY_DATABASE_URL`, and `AUTH_DATABASE_URL` with the existing least-privilege roles and explicitly enable `ERP_WORKSPACE_API=1`. Apply migrations only to the isolated staging database. No migrations or data imports have been executed against live data.

## HR integration details

Payroll imports retain supplied gross, net and employer-cost figures as integer kuruş. No statutory tax/SGK formula is invented, no journal entries are posted automatically, and net pay is not added a second time to employer cost. Project links and employment dates are validated. National identifiers, bank-account and health details are intentionally outside the supported personnel schema. Payroll import duplicates must be resolved through explicit row correction.

## Native Excel reports

A dependency-free XLSX exporter writes typed amounts and inline text, with formula execution disabled by construction. It includes formatted headers, column widths, filters, frozen header rows and landscape print settings. Regression tests cover workbook structure, sheet names, numeric cells, Turkish text, invalid data and formula-like text.

## Workspace main-application integration

Enable both ERP_WORKSPACE_API=1 and ERP_WORKSPACE_UI=1 only in the isolated staging environment after configuring the three existing least-privilege PostgreSQL connections. The default installation remains on its current SQLite architecture. Workspace tokens and selected firm are kept in session storage; financial snapshots are not restored from the legacy shared browser cache. Switching uses membership-verified workspace APIs and revision checks, clears HR previews/editor state and blocks on unsaved changes. Legacy user-administration and legacy audit screens are hidden in workspace mode; identity provisioning continues through the existing database administration path. Browser contract tests use synthetic HTTP fixtures; real membership, RLS and authentication remain covered by PostgreSQL integration CI.

PDF output now derives printable tables from the same report rows as Excel, including the four HR sections, rather than a placeholder page. Local test count after workspace/export integration: 79 passing.

## Unified financial review

The main Mali Denetim screen combines existing tested finance, commercial, project-cost, trial-balance and payroll engines. Sales/purchases/payroll are period-filtered; projects use net lifetime journal movements and payroll stays a separate reconciliation source to avoid double counting. Missing/invalid sections are explicit; unknown opening cash is not reported as zero. Trial-balance CSV imports remain in the browser session and are cleared on login/logout and firm changes. Excel/PDF reports include the full result sets while the screen limits each table to 100 rows. Warnings are review findings, not statutory tax/SGK assessments.

The preceding workspace, native XLSX and PDF package passed all CI jobs, including Chromium and report archive/XML checks. The expanded financial-review package requires its own CI result. Local test count: 83.
