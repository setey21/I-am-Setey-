BEGIN;

CREATE TABLE IF NOT EXISTS cv_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  media_asset_id uuid NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  title varchar(255) NOT NULL,
  language_code varchar(10) NOT NULL,
  version varchar(50) NOT NULL,
  is_current boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cv_documents_language_check CHECK (language_code IN ('en', 'am', 'ti'))
);

CREATE UNIQUE INDEX IF NOT EXISTS cv_documents_one_current_unique
  ON cv_documents(language_code)
  WHERE is_current = true;

CREATE TABLE IF NOT EXISTS page_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_path varchar(2000) NOT NULL,
  referrer text,
  visitor_hash varchar(128),
  viewed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS project_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  visitor_hash varchar(128),
  viewed_at timestamptz NOT NULL DEFAULT now()
);

COMMIT;
