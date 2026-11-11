-- STEP 1 of 2. Run this in the Supabase SQL Editor BEFORE deploying the new frontend.
-- Safe to run more than once. It changes nothing for the current site.
--
-- Why: the policy "profiles: public select by slug" lets anyone with the public
-- key read EVERY column of a detailer's profile, including the stored Google
-- Calendar token, plan and review URL. The booking page only needs a few
-- columns, so it will read them from this view instead. Step 2
-- (patch_profiles_lockdown.sql) then removes the public policy from the table.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS quote_settings jsonb;

-- The view runs with its owner's rights (security_invoker = false) so it can
-- read profiles after the public policy is gone. It only returns profiles that
-- have a booking link, and only these columns.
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
  quote_settings
FROM public.profiles
WHERE slug IS NOT NULL AND slug <> '';

-- IMPORTANT: read-only. Supabase grants full rights on new objects by default,
-- and a simple view like this one can be written through. Without these two
-- lines anyone could edit profiles through the view.
REVOKE ALL ON public.public_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_profiles TO anon, authenticated;

-- Make the API see the new view right away.
NOTIFY pgrst, 'reload schema';

-- Check: this should list SELECT only, for anon and authenticated.
SELECT grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name = 'public_profiles'
  AND grantee IN ('anon', 'authenticated', 'PUBLIC')
ORDER BY grantee, privilege_type;
