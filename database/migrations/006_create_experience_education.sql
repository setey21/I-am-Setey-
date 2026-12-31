BEGIN;

CREATE TABLE IF NOT EXISTS experiences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization varchar(255) NOT NULL,
  position varchar(255) NOT NULL,
  employment_type varchar(50),
  location varchar(255),
  description text,
  start_date date,
  end_date date,
  is_current boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT experiences_dates_check CHECK (is_current OR end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  CONSTRAINT experiences_current_check CHECK (NOT is_current OR end_date IS NULL)
);

CREATE TABLE IF NOT EXISTS experience_translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id uuid NOT NULL REFERENCES experiences(id) ON DELETE CASCADE,
  language_code varchar(10) NOT NULL,
  position varchar(255) NOT NULL,
  description text,
  CONSTRAINT experience_translations_language_check CHECK (language_code IN ('en', 'am', 'ti')),
  CONSTRAINT experience_translations_unique UNIQUE (experience_id, language_code)
);

CREATE TABLE IF NOT EXISTS education (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution varchar(255) NOT NULL,
  qualification varchar(255) NOT NULL,
  field_of_study varchar(255),
  location varchar(255),
  description text,
  start_date date,
  end_date date,
  is_current boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT education_dates_check CHECK (is_current OR end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  CONSTRAINT education_current_check CHECK (NOT is_current OR end_date IS NULL)
);

CREATE TABLE IF NOT EXISTS education_translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  education_id uuid NOT NULL REFERENCES education(id) ON DELETE CASCADE,
  language_code varchar(10) NOT NULL,
  qualification varchar(255) NOT NULL,
  description text,
  CONSTRAINT education_translations_language_check CHECK (language_code IN ('en', 'am', 'ti')),
  CONSTRAINT education_translations_unique UNIQUE (education_id, language_code)
);

CREATE TABLE IF NOT EXISTS certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(255) NOT NULL,
  issuing_organization varchar(255) NOT NULL,
  credential_id varchar(255),
  credential_url text,
  issue_date date,
  expiration_date date,
  media_asset_id uuid REFERENCES media_assets(id) ON DELETE SET NULL,
  description text,
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT certifications_dates_check CHECK (expiration_date IS NULL OR issue_date IS NULL OR expiration_date >= issue_date)
);

DROP TRIGGER IF EXISTS experiences_set_updated_at ON experiences;
CREATE TRIGGER experiences_set_updated_at BEFORE UPDATE ON experiences
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS education_set_updated_at ON education;
CREATE TRIGGER education_set_updated_at BEFORE UPDATE ON education
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS certifications_set_updated_at ON certifications;
CREATE TRIGGER certifications_set_updated_at BEFORE UPDATE ON certifications
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
