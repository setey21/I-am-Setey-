BEGIN;

CREATE TABLE IF NOT EXISTS portfolio_profile (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name varchar(150) NOT NULL,
  professional_title varchar(255) NOT NULL,
  short_bio text,
  detailed_bio text,
  location varchar(255),
  profile_image_media_id uuid REFERENCES media_assets(id) ON DELETE SET NULL,
  email varchar(320),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT portfolio_profile_email_check CHECK (email IS NULL OR email = lower(btrim(email)))
);

CREATE TABLE IF NOT EXISTS content_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type varchar(100) NOT NULL,
  content_key varchar(180) NOT NULL,
  title varchar(255),
  body jsonb NOT NULL DEFAULT '{}'::jsonb,
  status varchar(20) NOT NULL DEFAULT 'draft',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_entries_status_check CHECK (status IN ('draft', 'published', 'archived')),
  CONSTRAINT content_entries_key_unique UNIQUE (content_type, content_key)
);

CREATE TABLE IF NOT EXISTS content_translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_entry_id uuid NOT NULL REFERENCES content_entries(id) ON DELETE CASCADE,
  language_code varchar(10) NOT NULL,
  title varchar(255),
  body jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT content_translations_language_check CHECK (language_code IN ('en', 'am', 'ti')),
  CONSTRAINT content_translations_unique UNIQUE (content_entry_id, language_code)
);

CREATE TABLE IF NOT EXISTS social_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform varchar(100) NOT NULL,
  label varchar(150),
  url text NOT NULL,
  icon varchar(100),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS navigation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label varchar(150) NOT NULL,
  url varchar(500) NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS portfolio_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key varchar(180) NOT NULL UNIQUE,
  setting_value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS portfolio_profile_set_updated_at ON portfolio_profile;
CREATE TRIGGER portfolio_profile_set_updated_at BEFORE UPDATE ON portfolio_profile
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS content_entries_set_updated_at ON content_entries;
CREATE TRIGGER content_entries_set_updated_at BEFORE UPDATE ON content_entries
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS portfolio_settings_set_updated_at ON portfolio_settings;
CREATE TRIGGER portfolio_settings_set_updated_at BEFORE UPDATE ON portfolio_settings
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
