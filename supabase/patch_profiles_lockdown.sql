-- STEP 2 of 2. Run this in the Supabase SQL Editor only AFTER:
--   1. patch_public_profiles_view.sql has been run, and
--   2. the new frontend is live and your booking page loads from it.
-- If you run it earlier, the old booking page stops loading until you deploy.
-- Safe to run more than once.
--
-- Removes public read access to the profiles table. After this, a profile row
-- can be read only by its owner. Customers get the safe columns through the
-- public_profiles view.

DROP POLICY IF EXISTS "profiles: public select by slug" ON public.profiles;

-- Check: every policy left here should be an owner policy (auth.uid() = id).
-- If you see any other SELECT policy, send it to me before going further.
SELECT policyname, cmd, roles, qual
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'profiles'
ORDER BY policyname;
