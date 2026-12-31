# SBH Database Migration and Reconciliation Plan

## Phase 2 Status

Repository and backend audit complete. Live Neon metadata is not available locally, so this
plan is the reconciliation specification, not a claim that the live database is reconciled.

No live migration, data edit, table drop, or schema change was performed.

## Canonical Schema Decision

Preserve the live 40-table baseline rather than replacing it with the repository's older
30-table migration set.

Use these live table names as canonical unless read-only metadata proves an existing
incompatible implementation:

- `profiles`
- `experience`
- `admin_audit_logs`
- `project_category_links`
- `media_assets`
- `project_media`
- `resumes`
- `contact_messages`
- `site_settings`
- `navigation_items`

Compatibility aliases or view names may be considered only after live row and API data are
audited. Do not create duplicate canonical tables.

## Live Metadata Required Before Phase 3

Run read-only checks only in the dedicated portfolio database:

1. `information_schema.tables`
2. `information_schema.columns`
3. `information_schema.table_constraints`
4. `pg_constraint`
5. `pg_indexes`
6. Live migration history, if present
7. Row counts for all 40 tables
8. Foreign-key orphan checks
9. Unique and duplicate-key candidate checks
10. Existing NULL and status-value distribution

Never expose credentials or connection strings in reports or source files.

## Table Reconciliation Matrix

| Live table | Required decision | Migration action |
|---|---|---|
| `admin_users` | Add login lockout/reset fields only if absent | Add optional columns and constraints |
| `admin_roles` | Seed baseline roles | Data migration, not table recreation |
| `admin_permissions` | Seed permission catalog | Data migration |
| `admin_role_permissions` | Composite PK | Validate or add PK |
| `admin_user_roles` | Composite PK | Validate or add PK |
| `admin_sessions` | Add hashed session IDs, expiry, revoke, IP/UA metadata if absent | Forward additive migration |
| `admin_audit_logs` | Align with audit API | Add missing indexes/JSONB fields if required |
| `site_settings` | Canonical website settings | Preserve existing columns |
| `profiles` | Canonical profile model | JSONB translations and media FK as needed |
| `social_links` | Canonical social links | Preserve, add active/order fields if absent |
| `page_sections` | Dynamic section storage | Preserve JSONB content |
| `navigation_items` | Canonical navigation model | Reconcile route/JSONB labels |
| `skill_categories` | Dynamic categories | Preserve, add sort/publish fields if absent |
| `skills` | Dynamic skills | Preserve, add proficiency/publish fields if absent |
| `projects` | Canonical projects | Preserve existing JSONB/data shape |
| `project_categories` | Dynamic categories | Preserve |
| `project_category_links` | Composite PK | Validate existing PK |
| `project_technologies` | Unique project/technology | Validate constraints |
| `project_media` | Reconcile media FK | Preserve or map live column |
| `education` | Canonical education | Preserve JSONB fields |
| `experience` | Canonical experience | Preserve JSONB fields |
| `certifications` | Canonical certifications | Preserve media and verification fields |
| `services` | CRUD/services API | Add publishing/order fields if absent |
| `testimonials` | Moderation/publishing | Preserve |
| `media_assets` | Reconcile Cloudinary/Vercel provider metadata | Add provider-neutral fields without data loss |
| `resumes` | Canonical CV/resume model | Reconcile with repository `cv_documents` if present |
| `email_accounts` | OAuth account storage | Add encrypted-token fields only by migration |
| `email_sync_state` | Gmail sync cursors | Preserve one-row-per-account uniqueness |
| `email_threads` | Gmail thread identity | Composite uniqueness |
| `email_messages` | Gmail message identity | Composite uniqueness |
| `email_attachments` | Attachment metadata | Media FK/restrict rules |
| `contact_messages` | Public submissions | Reconcile sender column names |
| `conversations` | Internal messaging | Preserve |
| `conversation_participants` | Participant constraints | Validate XOR/role constraints |
| `conversation_messages` | Message sender constraints | Validate |
| `message_attachments` | Media restriction | Preserve |
| `notifications` | Read/unread notification model | Preserve |
| `email_delivery_logs` | Resend/Gmail log separation | Preserve status checks |
| `blog_categories` | Blog taxonomy | Preserve |
| `blog_posts` | Publishing and SEO | Preserve JSONB and status |
| `animation_presets` | Individual animation configuration | Preserve JSONB and active/status fields |

## Migration Safety Rules

Every migration must:

- Run in a transaction where PostgreSQL supports it.
- Use a unique numeric filename.
- Record a SHA-256 checksum in `schema_migrations`.
- Reject checksum changes after applying.
- Be forward-only in production.
- Use `IF NOT EXISTS` where rerun-safe.
- Use conditional constraints/indexes only after metadata inspection.
- Preserve existing rows and values.
- Use parameterized application SQL for data writes.
- Add indexes only for validated query and uniqueness needs.
- Avoid destructive `DROP TABLE`, `DROP COLUMN`, and table recreation.
- Avoid resetting or truncating production data.
- Include a live rollback/data-recovery note.

## Proposed Migration Sequence

No migration file should be applied until live metadata approval.

1. `011_reconcile_schema_migration_tracking`
   - Preserve or align migration tracking.
2. `012_reconcile_admin_auth_rbac`
   - Validate admin tables and composite keys.
   - Add session and login-hardening columns if absent.
3. `013_reconcile_profile_settings_navigation`
4. `014_reconcile_skills_projects_categories`
5. `015_reconcile_media_resume`
6. `016_reconcile_education_experience_certifications`
7. `017_reconcile_services_testimonials`
8. `018_reconcile_contact_internal_messaging`
9. `019_reconcile_gmail_integration`
10. `020_reconcile_notifications_email_delivery`
11. `021_reconcile_blog_animation`
12. `022_reconciliation_indexes_constraints`
13. `023_database_validation_views_or_checks`

Actual filenames and SQL depend on live metadata and may be consolidated or split by
transaction safety.

## Authentication Migration

Before admin login is changed:

- Create or confirm active `admin_users`.
- Hash one initial password with bcrypt.
- Do not use the monolithic plaintext environment password as database truth.
- Preserve existing environment login only as an emergency fallback until database login is
  verified.
- Add admin session rows only after session token hashing is implemented.
- Seed `super_admin` and required permissions.
- Assign the initial active super-admin role.

## Gmail Migration

Gmail migrations must include no plaintext refresh tokens.

Required storage fields:

- Encrypted refresh token.
- Encrypted access token only if needed.
- Encryption key identifier.
- Token expiry.
- OAuth scopes.
- Provider account ID.
- Connection status.
- Last sync state and error.

Token field values must use authenticated encryption and key identifiers. The frontend must
never receive token values.

## Public API Compatibility

Initial public endpoints will use this shape:

- `GET /api/v1/health`
- `GET /api/v1/public/profile`
- `GET /api/v1/public/settings`
- `GET /api/v1/public/navigation`
- `GET /api/v1/public/skills`
- `GET /api/v1/public/projects`
- `GET /api/v1/public/projects/:slug`
- `GET /api/v1/public/services`
- `GET /api/v1/public/blog`
- `GET /api/v1/public/blog/:slug`
- `GET /api/v1/public/resume`

Existing frontend adapter route names should be reconciled to the versioned contract before
implementation. Public endpoints must filter published/active records and never expose private
email, token, password, or administrative fields.

## Data Preservation Steps

Before each migration:

1. Export live schema metadata.
2. Export table row counts and hash-sensitive aggregate counts.
3. Validate foreign-key orphans.
4. Snapshot migration history.
5. Add new columns nullable or with safe defaults.
6. Backfill in bounded batches.
7. Validate backfills.
8. Apply constraints only after validation.
9. Run seed operations only as idempotent inserts.

No migration may reset, truncate, or recreate a live table merely to match repository SQL.

## Phase 2 Deliverable

This plan finalizes the reconciliation approach. Phase 3 has not started.

Approval needed for the next step: live read-only Neon metadata export and migration
generation against the dedicated portfolio database.
