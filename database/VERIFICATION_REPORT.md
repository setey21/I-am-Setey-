# Database Verification Report

Status: migration assets prepared; execution pending because `PORTFOLIO_DATABASE_URL` is not configured in this workspace.

## Asset Verification

- Twelve ordered SQL migration files prepared
- Migration tracking table prepared
- Dedicated portfolio environment variable required
- NEXORA database hostname/database refusal added
- UUID primary keys using `gen_random_uuid()`
- TIMESTAMPTZ timestamps used for database events
- JSONB used for content, settings, and audit details
- Updated-at triggers prepared
- Publishing and active-state constraints prepared
- Foreign keys, unique constraints, check constraints, and indexes prepared
- Certification and media API columns/types, including JSONB metadata, checked by the verifier
- Migration history is reported, but required schema is verified by columns/types rather than assumed migration filenames

## Pending Live Database Checks

After verifying that the dedicated `PORTFOLIO_DATABASE_URL` targets the SBH portfolio database, run:

```powershell
npm.cmd run db:migrate
npm.cmd run db:verify
```

The live verifier reports:

- Required table presence
- Migration history (informational; schema checks are authoritative)
- Constraint metadata
- Foreign keys
- Index metadata
- Insert/update/select/delete behavior inside a rolled-back transaction

No NEXORA database credentials or objects are referenced.
