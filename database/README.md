# SBH Portfolio PostgreSQL Database

This database is dedicated to the SBH personal portfolio. It must never be pointed at NEXORA or another application database.

## Configure

Set `PORTFOLIO_DATABASE_URL` only to the newly created Neon portfolio database:

```powershell
$env:PORTFOLIO_DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"
```

Do not use `DATABASE_URL`, `NEON_DATABASE_URL`, or `NEXORA_DATABASE_URL`. Do not put credentials in migration files or source control.

The certification manager uses the existing additive certification migrations. The verifier checks the required columns and types directly instead of assuming that another database's migration ledger uses the same filenames. Do not apply a migration or run the migration runner until the target is independently verified as the SBH database and its existing migration history is reconciled.

## Install and migrate

```powershell
npm.cmd install
npm.cmd run db:migrate
npm.cmd run db:verify
```

Run these commands only after independently verifying that `PORTFOLIO_DATABASE_URL` points to the SBH portfolio database. `db:migrate` applies pending numbered migrations without resetting or seeding data. The backend also requires `PORTFOLIO_DATABASE_URL` and ignores generic `DATABASE_URL` to avoid selecting another application's database.

## Convert an empty database from the monolithic SQL draft

The 40-table pasted SQL is not compatible with the repository migrations. If the dedicated Neon
portfolio database is empty and contains no data from the monolithic draft that must be kept,
rebuild it with the canonical migrations:

```powershell
$env:PORTFOLIO_DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"
$env:SBH_CONFIRM_RESET="YES_RESET_DEDICATED_PORTFOLIO_DB"
npm.cmd run db:reset-migrate
npm.cmd run db:seed
npm.cmd run db:verify
Remove-Item Env:PORTFOLIO_DATABASE_URL
Remove-Item Env:SBH_CONFIRM_RESET
```

The reset command refuses to run unless `SBH_CONFIRM_RESET` contains the exact confirmation
value. It drops and recreates only `public` in the database selected by
`PORTFOLIO_DATABASE_URL`; it must not be run against NEXORA or a database containing data.

The migration runner:

- Requires `PORTFOLIO_DATABASE_URL`
- Refuses a URL containing `nexora`
- Uses `pgcrypto` and `schema_migrations`
- Runs SQL files in filename order
- Uses a transaction per migration
- Rejects modified applied migration checksums
- Records applied migrations only after successful commit

## Create the first administrator

Supply the password through an environment variable. No default password is stored:

```powershell
$env:SBH_ADMIN_PASSWORD="use-a-unique-password-of-at-least-20-characters"
npm.cmd run db:create-admin -- --name "Setey Brhaney Haftie" --email "seteybrhaney8@gmail.com"
Remove-Item Env:SBH_ADMIN_PASSWORD
```

The command creates or updates only an active administrator row. Public registration is not implemented.

## Publishing rules

- Projects, content entries: `draft`, `published`, or `archived`
- Skills, experiences, education, certifications: `is_published` and `is_active` where applicable
- Public queries must apply both published/active rules
- Authentication, drafts, message notes, replies, and audit records remain private

## Cloudinary media

Store only file metadata and Cloudinary public IDs/secure URLs in `media_assets`. PostgreSQL must not store large binary files.
