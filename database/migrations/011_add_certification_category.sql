ALTER TABLE public.certifications
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'General';
