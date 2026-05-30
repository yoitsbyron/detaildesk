-- ============================================================
-- DetailDesk — Database Schema + RLS Policies
-- Run this entire file in the Supabase SQL Editor once.
-- ============================================================


-- ─── Tables ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT,
  phone         TEXT,
  plan          TEXT DEFAULT 'free',
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.clients (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  email      TEXT,
  phone      TEXT,
  notes      TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.vehicles (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id  UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  make       TEXT,
  model      TEXT,
  year       INTEGER,
  color      TEXT,
  license_plate TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.estimates (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client     TEXT NOT NULL,
  car_type   TEXT NOT NULL DEFAULT 'sedan',
  services   TEXT[]  NOT NULL DEFAULT '{}',
  addons     TEXT[]  NOT NULL DEFAULT '{}',
  total      INTEGER NOT NULL DEFAULT 0,
  status     TEXT NOT NULL DEFAULT 'draft'
               CHECK (status IN ('draft','sent','accepted')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bookings (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client     TEXT NOT NULL,
  service_id TEXT,
  date       DATE,
  time       TIME,
  car_type   TEXT NOT NULL DEFAULT 'sedan',
  notes      TEXT,
  status     TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending','confirmed','completed')),
  price      INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);


-- ─── Enable Row Level Security ────────────────────────────────────────────────

ALTER TABLE public.profiles  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings  ENABLE ROW LEVEL SECURITY;


-- ─── RLS Policies ────────────────────────────────────────────────────────────
-- Pattern: each user can only SELECT / INSERT / UPDATE / DELETE their own rows.

-- profiles (id = auth.uid(), not user_id)
CREATE POLICY "profiles: owner select" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles: owner insert" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles: owner update" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- clients
CREATE POLICY "clients: owner select" ON public.clients
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "clients: owner insert" ON public.clients
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "clients: owner update" ON public.clients
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "clients: owner delete" ON public.clients
  FOR DELETE USING (auth.uid() = user_id);

-- vehicles (no user_id column — security via client_id → clients.user_id)
CREATE POLICY "vehicles: owner select" ON public.vehicles
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.clients WHERE clients.id = vehicles.client_id AND clients.user_id = auth.uid()));
CREATE POLICY "vehicles: owner insert" ON public.vehicles
  FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.clients WHERE clients.id = vehicles.client_id AND clients.user_id = auth.uid()));
CREATE POLICY "vehicles: owner update" ON public.vehicles
  FOR UPDATE USING (EXISTS (SELECT 1 FROM public.clients WHERE clients.id = vehicles.client_id AND clients.user_id = auth.uid()));
CREATE POLICY "vehicles: owner delete" ON public.vehicles
  FOR DELETE USING (EXISTS (SELECT 1 FROM public.clients WHERE clients.id = vehicles.client_id AND clients.user_id = auth.uid()));

-- estimates
CREATE POLICY "estimates: owner select" ON public.estimates
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "estimates: owner insert" ON public.estimates
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "estimates: owner update" ON public.estimates
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "estimates: owner delete" ON public.estimates
  FOR DELETE USING (auth.uid() = user_id);

-- bookings
CREATE POLICY "bookings: owner select" ON public.bookings
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "bookings: owner insert" ON public.bookings
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "bookings: owner update" ON public.bookings
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "bookings: owner delete" ON public.bookings
  FOR DELETE USING (auth.uid() = user_id);


-- ─── Auto-create profile on signup ───────────────────────────────────────────
-- Fires whenever a new row is inserted into auth.users (i.e. every sign-up).

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id)
  VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
