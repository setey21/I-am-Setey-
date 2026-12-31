# SBH Portfolio Database ERD

```mermaid
erDiagram
  admin_users ||--o{ admin_sessions : owns
  admin_users ||--o{ password_reset_tokens : owns
  admin_users o|--o{ audit_logs : performs
  admin_users o|--o{ media_assets : uploads

  skill_categories ||--o{ skills : contains
  media_assets o|--o{ skills : previews
  skills ||--o{ skill_translations : translated_by

  projects o|--o| media_assets : has_cover
  projects ||--o{ project_category_assignments : assigned_to
  project_categories ||--o{ project_category_assignments : includes
  projects ||--o{ project_technologies : uses
  skills o|--o{ project_technologies : linked_by
  projects ||--o{ project_media : has_gallery
  media_assets ||--o{ project_media : displayed_in

  experiences ||--o{ experience_translations : translated_by
  education ||--o{ education_translations : translated_by
  media_assets o|--o{ certifications : evidence

  contact_messages ||--o{ message_notes : has
  admin_users o|--o{ message_notes : writes
  contact_messages ||--o{ message_replies : receives

  media_assets o|--o{ portfolio_profile : profile_image
  content_entries ||--o{ content_translations : translated_by

  media_assets ||--o{ cv_documents : stores
  projects ||--o{ project_views : receives
```

## Relationship Notes

- User and session/password records use UUID foreign keys with cascading deletion for sessions and reset tokens.
- Audit logs use `ON DELETE SET NULL` to preserve the audit event after an administrator account is removed.
- Media ownership uses `ON DELETE SET NULL` where a record can remain meaningful without media.
- Project relationships cascade when the project is deleted.
- Deleting a skill does not delete a project technology record; `skill_id` becomes null.
- Project media uses a unique project/media pair.
- Contact notes and replies cascade with their parent message.
- Message reply delivery is sent only when `delivery_status = 'sent'` and `sent_at` is populated.
- Published records are filtered in public application queries; database flags are not public API fields.
