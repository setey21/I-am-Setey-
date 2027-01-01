BEGIN;

ALTER TABLE public.certifications
  ADD COLUMN IF NOT EXISTS slug varchar(300),
  ADD COLUMN IF NOT EXISTS recipient_name varchar(255),
  ADD COLUMN IF NOT EXISTS image_media_id uuid,
  ADD COLUMN IF NOT EXISTS pdf_media_id uuid,
  ADD COLUMN IF NOT EXISTS learning_outcomes jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS skills_gained jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS seo_title jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS seo_description jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'General';

WITH candidates AS (
  SELECT id,
         COALESCE(
           NULLIF(btrim(slug), ''),
           NULLIF(
             regexp_replace(
               lower(COALESCE(
                 to_jsonb(name) ->> 'en',
                 to_jsonb(name) ->> 'am',
                 to_jsonb(name) ->> 'ti',
                 to_jsonb(name) ->> 'om',
                 to_jsonb(name) #>> '{}',
                 ''
               )),
               '[^a-z0-9]+',
               '-',
               'g'
             ),
             ''
           ),
           'certification'
         ) AS candidate
  FROM public.certifications
),
ranked AS (
  SELECT id,
         candidate,
         count(*) OVER (PARTITION BY candidate) AS duplicate_count
  FROM candidates
)
UPDATE public.certifications AS certification
SET slug = CASE
  WHEN ranked.duplicate_count = 1 THEN left(ranked.candidate, 300)
  ELSE left(ranked.candidate, 255) || '-' || replace(certification.id::text, '-', '')
END
FROM ranked
WHERE certification.id = ranked.id
  AND (certification.slug IS NULL OR btrim(certification.slug) = ''
    OR ranked.duplicate_count > 1);

ALTER TABLE public.certifications
  ALTER COLUMN slug SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS certifications_slug_unique_idx
  ON public.certifications (slug);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.certifications'::regclass
      AND conname = 'certifications_image_media_id_fkey'
  ) THEN
    ALTER TABLE public.certifications
      ADD CONSTRAINT certifications_image_media_id_fkey
      FOREIGN KEY (image_media_id)
      REFERENCES public.media_assets (id)
      ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.certifications'::regclass
      AND conname = 'certifications_pdf_media_id_fkey'
  ) THEN
    ALTER TABLE public.certifications
      ADD CONSTRAINT certifications_pdf_media_id_fkey
      FOREIGN KEY (pdf_media_id)
      REFERENCES public.media_assets (id)
      ON DELETE SET NULL;
  END IF;
END
$$;

COMMIT;
