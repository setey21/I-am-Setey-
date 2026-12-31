# SBH Portfolio Backend Audit

## Phase 1 Status

Repository audit completed. Live Neon PostgreSQL metadata was not audited because
`PORTFOLIO_DATABASE_URL` is not configured in this workspace and no `.env.local` file is
present. No migrations were run and no database or production data was changed.

## Current Backend Architecture

The repository currently uses Vercel serverless functions rather than an Express server.

Backend routes:

| Route | Methods | Responsibility | Status |
|---|---|---:|---|
| `/api/admin/login` | POST | Password login and signed session cookie | Implemented, environment-password only |
| `/api/admin/logout` | POST | Clear signed session cookie | Implemented |
| `/api/admin/session` | GET | Report session authentication | Implemented |
| `/api/admin/upload` | POST | Authorize Vercel Blob CV upload | Implemented |
| `/api/cv` | GET | List published Vercel Blob CV metadata | Implemented |
| `/api/contact` | POST | Validate and send contact email through Resend | Implemented |

There is no current `/api/v1/*` route tree, Express application, controller/service/repository
layer, health endpoint, centralized error middleware, or backend route registry.

## Dependencies

Existing backend-related dependencies:

- `pg`
- `bcryptjs`
- `dotenv`
- `@vercel/blob`

Missing packages or integrations needed for the requested backend:

- Express
- Helmet
- CORS allowlist middleware
- Rate limiting
- Google OAuth and Gmail API client
- Cloudinary SDK if Cloudinary becomes the selected provider
- Authenticated encryption support for Gmail tokens
- Resend SDK is currently not used; contact delivery calls the HTTP API directly

The use of `bcryptjs` is consistent with password hashing, but it is not currently used by
the authentication API.

## Authentication Audit

### Implemented

- HTTP-only `admin_session` cookie.
- HMAC-SHA256 signed expiry/session value.
- Same-origin validation for login, logout, upload, and contact endpoints.
- Password length requirements.
- Session secret length requirements.
- Session expiry of eight hours.
- Logout cookie clearing.
- Basic timing-safe password comparison.

### Security Gaps

- Login is based on a single `ADMIN_PASSWORD` environment variable, not `admin_users`.
- Password is compared as plaintext directly; no bcrypt/Argon2 database password exists.
- The signed cookie is not backed by `admin_sessions` or revocation state.
- Logout only clears the browser cookie; it cannot revoke a server-side session.
- No login attempt tracking or lockout.
- No password reset flow.
- No password change flow.
- No database-backed admin CRUD or invitations.
- No CSRF token is implemented.
- SameSite=Strict and origin checks reduce CSRF risk, but CSRF protection is not explicit.
- Cookie scope is `/api/admin`, while public API routes have no authenticated middleware.
- No RBAC.
- No audit logging from live authentication handlers.
- No session rotation after login.
- No constant-time HMAC verification issue: the signature itself is timing-safe.

## 40-Table Live Baseline

The supplied live-baseline description contains these 40 tables:

`admin_users`, `admin_roles`, `admin_permissions`, `admin_role_permissions`,
`admin_user_roles`, `admin_sessions`, `admin_audit_logs`, `site_settings`, `profiles`,
`social_links`, `page_sections`, `navigation_items`, `skill_categories`, `skills`,
`projects`, `project_categories`, `project_category_links`, `project_technologies`,
`project_media`, `education`, `experience`, `certifications`, `services`, `testimonials`,
`media_assets`, `resumes`, `email_accounts`, `email_sync_state`, `email_threads`,
`email_messages`, `email_attachments`, `contact_messages`, `conversations`,
`conversation_participants`, `conversation_messages`, `message_attachments`,
`notifications`, `email_delivery_logs`, `blog_categories`, `blog_posts`,
`animation_presets`.

The live baseline SQL was supplied, but live table definitions and indexes are not available
until read-only PostgreSQL metadata access is configured.

## Repository Migration Schema Audit

The repository currently has ten migration files:

1. Extensions and migration tracking.
2. Environment/session-oriented admin tables.
3. Media metadata.
4. Skill categories and translations.
5. Projects and project relationships.
6. Experience, education, and certifications.
7. Contact messages and replies.
8. Portfolio profile and content.
9. CV documents and analytics.
10. Indexes.

Main naming differences between the live baseline and repository migrations:

| Repository concept | Live baseline concept | Audit result |
|---|---|---|
| `audit_logs` | `admin_audit_logs` | Do not add duplicate logs; reconcile names and data |
| `portfolio_profile` | `profiles` | Reconcile name and field shape |
| `experiences` | `experience` | Reconcile singular/plural naming |
| `project_category_assignments` | `project_category_links` | Reconcile junction table name |
| `cv_documents` | `resumes` | Decide canonical CV/resume model |
| `media_assets` | `media_assets` | Compare live columns carefully before migration |
| `project_media.media_asset_id` | `project_media.media_id` | Reconcile foreign-key column |
| `contact_messages.full_name/email` | `contact_messages.sender_name/sender_email` | Reconcile API and live data |
| `navigation_items.label/url` | `navigation_items.label/route` | Reconcile route and JSONB shape |
| `portfolio_settings` | `site_settings` | Reconcile settings concepts |

The repository migrations must not be rerun blindly against the 40-table live database:

- `CREATE TABLE IF NOT EXISTS` can hide incompatible column differences.
- Seed SQL assumes repository table and column names.
- Live migration tracking must be inspected before applying anything.
- Some live 40-table tables may already contain production data.
- The repository education seed contains a currently malformed insert in the working file.
  It was explicitly left undone and is not changed in this audit.

## Media Audit

The existing configured provider is Vercel Blob for CV uploads.

### Current Behavior

- Vercel Blob client uploads the fixed pathname
  `portfolio-cv/Setey-Brhaney-Haftie-CV.pdf`.
- Upload size is restricted to 50 MB.
- Upload type is restricted to PDF.
- Upload overwrite is enabled.
- The public CV endpoint searches Blob objects.
- Static public CV fallback is included in `public/images`.
- Media table support exists in repository migrations.

### Gaps

- No Cloudinary integration currently exists.
- No general media library upload route.
- No provider adapter.
- No image/video/PDF metadata endpoint.
- No secure content validation beyond filename/MIME checks.
- No orphan cleanup.
- No deletion protection.
- No references to media metadata are persisted for Vercel Blob CV uploads.
- Existing Vercel Blob storage is working only if environment credentials and Blob connection
  are configured and tested.

Cloudinary and Vercel Blob should remain separate provider choices until one is formally
selected and migrated. Do not silently replace the working CV storage.

## Resend Audit

Contact delivery calls Resend's HTTP API directly.

Existing behavior:

- Same-origin validation.
- Honeypot field.
- Required-field validation.
- Email pattern validation.
- Subject/message length validation.
- Reply-to header set to visitor email.
- Missing configuration returns 503.
- Provider failure returns 502.

Gaps:

- Contact submissions are not persisted in `contact_messages`.
- No Resend delivery log.
- No retry system.
- No webhook verification or deduplication.
- No rate limiting.
- No IP hash or abuse metadata.
- No administrator notification.
- No reply workflow.
- No background queue.

Tests exercise provider failure and validation but do not prove a real Resend account can
deliver email.

## Gmail Audit

No Gmail implementation exists.

Missing:

- Google OAuth configuration.
- OAuth state and callback validation.
- Token exchange.
- Authenticated refresh-token encryption.
- Gmail API client.
- `email_accounts` integration.
- Sync state and cursor handling.
- Thread/message synchronization.
- Sent/received views.
- Compose/reply/forward.
- Attachment metadata and download/upload.
- Revocation and expiration handling.
- Duplicate synchronization prevention.
- RBAC for mailbox access.

No Gmail route or environment variable exists in this repository.

## Dynamic API Audit

The frontend `publicApi` adapter expects these routes:

- `/api/public/content`
- `/api/public/skills`
- `/api/public/projects`
- `/api/public/projects/:slug`
- `/api/public/services`
- `/api/public/blog`
- `/api/public/blog/:slug`
- `/api/public/settings`
- `/api/public/resume`

None of these routes currently exist in `api/`.

Existing repository migrations define the relevant content tables, but no public or
administrator CRUD repositories or handlers exist.

## Database Migration Audit

The migration runner:

- Requires `PORTFOLIO_DATABASE_URL`.
- Refuses database targets containing `nexora`.
- Uses `pgcrypto`.
- Uses `schema_migrations`.
- Uses checksum validation.
- Runs SQL files in filename order.
- Uses transactions per migration file.

Missing or unsafe areas:

- Live migration history cannot be checked.
- Live table/column metadata cannot be checked.
- Migration runner does not inspect existing 40-table schema before `IF NOT EXISTS`.
- No migration down/rollback manifest.
- No live data-preservation dry run.
- No migration test database.
- No reconciliation migration for the live baseline.
- No live constraints/index comparison.
- No orphan/foreign-key validation.
- No duplicate or null-row reporting.

## Security and Deployment Audit

Positive:

- `.env*` files are ignored except `.env.example`.
- No real credentials were found in source.
- Same-origin and XSS-related input handling exist in contact/admin routes.
- Vercel Blob and Resend secrets are server-side environment variables.
- `/admin` is marked `noindex,nofollow`.

Missing or concerning:

- No Helmet-equivalent headers for all API responses.
- No CORS allowlist.
- No general rate limiter.
- No account-specific login rate limiting.
- No CSRF middleware.
- No request logging.
- No centralized safe error response.
- No API versioning.
- No graceful shutdown in serverless environment.
- No production database pool lifecycle exposed to serverless routes.
- No database-backed authorization.
- No Gmail secret handling.
- No Resend webhook verification.

## Route and Frontend Compatibility Audit

The public frontend contains static/fallback content and no dynamic API calls on the main
portfolio page. The separate new services, blog, resume, and project components call the
missing public API adapter routes.

The frontend should not be considered dynamically connected until public API handlers exist
and return the expected response shape.

## Live Database Validation Blocker

To safely create reconciliation migrations, the following read-only information is required:

- `information_schema.tables`
- `information_schema.columns`
- `information_schema.table_constraints`
- `pg_constraint`
- `pg_indexes`
- `schema_migrations` or equivalent migration history
- Table row counts
- Orphan-reference queries
- Duplicate-key candidates

No live database credentials are available in this repository session.

## Recommended Next Phase

Do not apply migrations or implement CRUD against the live database yet.

After approval of the reconciliation approach, use:

1. A dedicated read-only Neon connection.
2. A live schema export.
3. A table/column reconciliation matrix.
4. A forward-only migration set.
5. A dedicated test database.
6. Seed and verification runs.
7. Then authentication and RBAC implementation.
