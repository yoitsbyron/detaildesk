-- Run in the Supabase SQL Editor. Safe to run more than once.
-- Run it before deploying the frontend that has "Your booking page" in Settings.
-- (The booking page still loads without it, just with the default blue and no logo.)
--
-- Adds a detailer's brand color, logo and service area, shows them on the
-- public booking page, and creates a public 'branding' bucket for logos.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS brand_color  text,
  ADD COLUMN IF NOT EXISTS logo_url     text,
  ADD COLUMN IF NOT EXISTS service_area text;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_brand_color_hex;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_brand_color_hex
  CHECK (brand_color IS NULL OR brand_color ~ '^#[0-9a-fA-F]{6}$');

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_service_area_len;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_service_area_len
  CHECK (service_area IS NULL OR char_length(service_area) <= 60);

-- Same view as patch_public_profiles_view.sql with three columns added at the end
-- (Postgres only lets CREATE OR REPLACE VIEW add columns at the end).
CREATE OR REPLACE VIEW public.public_profiles
WITH (security_invoker = false) AS
SELECT
  id,
  slug,
  business_name,
  full_name,
  phone,
  working_days,
  working_hours,
  buffer_minutes,
  booking_window_days,
  quote_settings,
  brand_color,
  logo_url,
  service_area
FROM public.profiles
WHERE slug IS NOT NULL AND slug <> '';

-- Keep the view read-only (see patch_public_profiles_view.sql for why).
REVOKE ALL ON public.public_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_profiles TO anon, authenticated;

-- Logo bucket: public to read, 2 MB images only. Each detailer can write only
-- inside a folder named with their own user id.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('branding', 'branding', true, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "branding: owner insert" ON storage.objects;
CREATE POLICY "branding: owner insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'branding' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "branding: owner update" ON storage.objects;
CREATE POLICY "branding: owner update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'branding' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "branding: owner delete" ON storage.objects;
CREATE POLICY "branding: owner delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'branding' AND (storage.foldername(name))[1] = auth.uid()::text);

NOTIFY pgrst, 'reload schema';

-- Check: should list the three new columns.
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'public_profiles'
  AND column_name IN ('brand_color', 'logo_url', 'service_area');
