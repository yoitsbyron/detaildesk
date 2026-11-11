-- Run this in the Supabase SQL Editor AFTER the updated public-booking function
-- is deployed and you have confirmed a test booking from your booking page works.
--
-- Why: the booking page saves bookings through the public-booking edge function,
-- which uses the service role and works out the price on the server. These three
-- older policies still let anyone holding the public anon key insert clients,
-- vehicles and bookings directly, with any price they like, skipping that
-- function. Nothing in the app needs them any more.
-- Safe to run more than once.

DROP POLICY IF EXISTS "clients: public insert"  ON public.clients;
DROP POLICY IF EXISTS "vehicles: public insert" ON public.vehicles;
DROP POLICY IF EXISTS "bookings: public insert" ON public.bookings;

-- Check: every INSERT policy left on these tables should be an owner policy.
SELECT tablename, policyname, roles, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('clients', 'vehicles', 'bookings')
  AND cmd IN ('INSERT', 'ALL')
ORDER BY tablename, policyname;
