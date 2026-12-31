# Database Verification Report

Status: migration assets prepared; execution pending because `PORTFOLIO_DATABASE_URL` is not configured in this workspace.

## Asset Verification

- Ten ordered SQL migration files prepared
- Migration tracking table prepared
- Dedicated portfolio environment variable required
- NEXORA database hostname/database refusal added
- UUID primary keys using `gen_random_uuid()`
- TIMESTAMPTZ timestamps used for database events
- JSONB used for content, settings, and audit details
- Updated-at triggers prepared
- Publishing and active-state constraints prepared
- Foreign keys, unique constraints, check constraints, and indexes prepared

## Pending Live Database Checks

After setting the dedicated `PORTFOLIO_DATABASE_URL`, run:

```powershell
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run db:verify
```

The live verifier reports:

- Required table presence
- Migration history
- Constraint metadata
- Foreign keys
- Index metadata
- Insert/update/select/delete behavior inside a rolled-back transaction

No NEXORA database credentials or objects are referenced.
