-- Run this in the Supabase SQL Editor once.
-- Enables the public /book/:slug page to create clients, vehicles, and bookings
-- without the visitor being logged in.

-- ── 1. Slug column on profiles ────────────────────────────────────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE;

-- ── 2. Anyone can read a profile that has a slug (powers the page load) ───────
DROP POLICY IF EXISTS "profiles: public select by slug" ON public.profiles;
CREATE POLICY "profiles: public select by slug" ON public.profiles
  FOR SELECT USING (slug IS NOT NULL AND slug <> '');

-- ── 3. Anon visitors can insert a client for a detailer who has a slug ────────
--    auth.uid() IS NULL is true only for unauthenticated (anon key) requests.
DROP POLICY IF EXISTS "clients: public insert" ON public.clients;
CREATE POLICY "clients: public insert" ON public.clients
  FOR INSERT WITH CHECK (
    auth.uid() IS NULL AND
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = user_id
        AND slug IS NOT NULL
        AND slug <> ''
    )
  );

-- ── 4. Anon visitors can insert a vehicle for a client just created above ─────
--    Vehicles have no user_id; security goes through client_id → clients.user_id.
DROP POLICY IF EXISTS "vehicles: public insert" ON public.vehicles;
CREATE POLICY "vehicles: public insert" ON public.vehicles
  FOR INSERT WITH CHECK (
    auth.uid() IS NULL AND
    EXISTS (
      SELECT 1 FROM public.clients c
      JOIN  public.profiles p ON p.id = c.user_id
      WHERE c.id = client_id
        AND p.slug IS NOT NULL
        AND p.slug <> ''
    )
  );

-- ── 5. Anon visitors can insert a booking for a detailer who has a slug ───────
DROP POLICY IF EXISTS "bookings: public insert" ON public.bookings;
CREATE POLICY "bookings: public insert" ON public.bookings
  FOR INSERT WITH CHECK (
    auth.uid() IS NULL AND
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = user_id
        AND slug IS NOT NULL
        AND slug <> ''
    )
  );
