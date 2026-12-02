# Production release blocked

A Vercel CLI authentication file was found in the public repository, including Git history. Credential values are intentionally not repeated here.

The release branch removes .appdata/com.vercel.cli/Data/auth.json and ignores machine-local CLI data/cache directories. A regression test prevents reintroduction in the release checkout. This does not revoke credentials or remove historical copies. Main has not been merged or deployed.

Before production:
- Revoke the exposed Vercel CLI credentials/session and reconnect through a trusted provider connection. Do not reuse credentials from repository history.
- Identify the actual live URL and hosting project.
- Verify its storage backend and a recoverable current backup before updating the application.
- Confirm that no migration, initialization, or deployment directory change will replace live financial state.

Prior code/browser/PostgreSQL checks passed. They do not prove that the uninspected live data is backed up or safe to redeploy. No live financial records have been changed.
