# SBH Portfolio Table Documentation

## Authentication and Security

- `admin_users`: private administrator accounts. Email is normalized and unique.
- `admin_sessions`: hashed session tokens with expiry and revocation.
- `password_reset_tokens`: hashed reset tokens with expiry and use status.
- `audit_logs`: immutable-style administrative event metadata and JSONB details.

## Skills

- `skill_categories`: reusable sections for skills.
- `skills`: reusable records for current and future skills.
- `skill_translations`: optional English, Amharic, or Tigrinya skill text.

## Projects

- `projects`: project case-study records and publishing metadata.
- `project_categories`: reusable project filters.
- `project_category_assignments`: many-to-many project/category mapping.
- `project_technologies`: multiple technologies or linked skill records per project.
- `project_media`: ordered image, screenshot, or video gallery records.

## Media

- `media_assets`: Cloudinary metadata only. No binary media is stored in PostgreSQL. The current API stores original filename, MIME type, size, delivery URL, storage public ID/resource type, checksum, alt text, upload date, publication state, and JSONB title/description. Legacy metadata columns remain available during the additive schema upgrade.

## Experience and Education

- `experiences`: verified work, internship, and training records.
- `experience_translations`: optional translated position and description.
- `education`: degrees and academic records.
- `education_translations`: optional translated qualification and description.
- `certifications`: slugs, localized details, issue/expiry dates, category, publication state, and optional image/PDF `media_assets` references (plus the legacy media reference). Public delivery requires a valid Cloudinary image or raw PDF; certificate media is preserved when a certification record is deleted.

## Contact

- `contact_messages`: public messages saved to the database.
- `message_notes`: private administrator notes.
- `message_replies`: email reply attempts and confirmed provider delivery metadata.

## Website Content

- `portfolio_profile`: singleton profile record.
- `content_entries`: reusable dynamic content with JSONB flexible body.
- `content_translations`: optional translated content.
- `social_links`: public profile links.
- `navigation_items`: configurable navigation.
- `portfolio_settings`: JSONB key/value settings.

## CV and Analytics

- `cv_documents`: CV media versions and current/published selection.
- `page_views`: actual page-view events.
- `project_views`: actual project-view events.

No seed script inserts sample page views or project views.
