BEGIN;

CREATE TABLE IF NOT EXISTS skill_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(150) NOT NULL,
  slug varchar(180) NOT NULL UNIQUE,
  description text,
  icon varchar(100),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES skill_categories(id) ON DELETE RESTRICT,
  name varchar(150) NOT NULL,
  slug varchar(180) NOT NULL UNIQUE,
  description text,
  proficiency_level varchar(30),
  icon varchar(100),
  media_asset_id uuid REFERENCES media_assets(id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT skills_proficiency_check CHECK (
    proficiency_level IS NULL OR proficiency_level IN ('beginner', 'intermediate', 'advanced', 'expert')
  )
);

CREATE TABLE IF NOT EXISTS skill_translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  skill_id uuid NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  language_code varchar(10) NOT NULL,
  display_name varchar(150) NOT NULL,
  description text,
  CONSTRAINT skill_translations_language_check CHECK (language_code IN ('en', 'am', 'ti')),
  CONSTRAINT skill_translations_unique UNIQUE (skill_id, language_code)
);

DROP TRIGGER IF EXISTS skill_categories_set_updated_at ON skill_categories;
CREATE TRIGGER skill_categories_set_updated_at BEFORE UPDATE ON skill_categories
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS skills_set_updated_at ON skills;
CREATE TRIGGER skills_set_updated_at BEFORE UPDATE ON skills
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
