BEGIN;

CREATE INDEX IF NOT EXISTS admin_sessions_user_expires_idx ON admin_sessions(admin_user_id, expires_at);
CREATE INDEX IF NOT EXISTS password_reset_tokens_user_expiry_idx ON password_reset_tokens(admin_user_id, expires_at);
CREATE INDEX IF NOT EXISTS audit_logs_admin_created_idx ON audit_logs(admin_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS skills_category_published_idx ON skills(category_id, is_published, is_active, sort_order);
CREATE INDEX IF NOT EXISTS projects_status_featured_idx ON projects(status, is_featured, sort_order);
CREATE INDEX IF NOT EXISTS project_technologies_project_idx ON project_technologies(project_id, sort_order);
CREATE INDEX IF NOT EXISTS project_media_project_idx ON project_media(project_id, sort_order);
CREATE INDEX IF NOT EXISTS experiences_published_idx ON experiences(is_published, sort_order);
CREATE INDEX IF NOT EXISTS education_published_idx ON education(is_published, sort_order);
CREATE INDEX IF NOT EXISTS certifications_published_idx ON certifications(is_published, sort_order);
CREATE INDEX IF NOT EXISTS contact_messages_status_created_idx ON contact_messages(status, created_at DESC);
CREATE INDEX IF NOT EXISTS message_notes_message_idx ON message_notes(message_id, created_at);
CREATE INDEX IF NOT EXISTS message_replies_message_idx ON message_replies(message_id, created_at);
CREATE INDEX IF NOT EXISTS content_entries_status_idx ON content_entries(status, sort_order);
CREATE INDEX IF NOT EXISTS social_links_active_idx ON social_links(is_active, sort_order);
CREATE INDEX IF NOT EXISTS navigation_items_active_idx ON navigation_items(is_active, sort_order);
CREATE INDEX IF NOT EXISTS page_views_viewed_idx ON page_views(viewed_at DESC);
CREATE INDEX IF NOT EXISTS project_views_project_viewed_idx ON project_views(project_id, viewed_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS portfolio_profile_singleton_idx ON portfolio_profile ((true));
CREATE INDEX IF NOT EXISTS skill_translations_skill_language_idx ON skill_translations(skill_id, language_code);
CREATE INDEX IF NOT EXISTS experience_translations_experience_language_idx ON experience_translations(experience_id, language_code);
CREATE INDEX IF NOT EXISTS education_translations_education_language_idx ON education_translations(education_id, language_code);
CREATE INDEX IF NOT EXISTS content_translations_entry_language_idx ON content_translations(content_entry_id, language_code);

COMMIT;
