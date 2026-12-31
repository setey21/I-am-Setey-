BEGIN;

CREATE TABLE IF NOT EXISTS media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name varchar(255) NOT NULL,
  original_file_name varchar(255) NOT NULL,
  media_type varchar(20) NOT NULL,
  mime_type varchar(150) NOT NULL,
  file_size bigint,
  storage_provider varchar(40) NOT NULL DEFAULT 'cloudinary',
  storage_public_id varchar(500),
  secure_url text,
  alt_text varchar(500),
  width integer,
  height integer,
  duration_seconds integer,
  uploaded_by uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT media_assets_type_check CHECK (media_type IN ('image', 'video', 'document', 'other')),
  CONSTRAINT media_assets_size_check CHECK (file_size IS NULL OR file_size >= 0),
  CONSTRAINT media_assets_dimensions_check CHECK (
    (width IS NULL OR width > 0) AND (height IS NULL OR height > 0)
  ),
  CONSTRAINT media_assets_duration_check CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  CONSTRAINT media_assets_location_check CHECK (
    (storage_public_id IS NOT NULL AND secure_url IS NOT NULL)
    OR (storage_public_id IS NULL AND secure_url IS NULL)
  )
);

COMMIT;
