-- Run in Supabase SQL Editor.
-- Creates the services table, policies, and auto-seeding trigger.

CREATE TABLE IF NOT EXISTS public.services (
  id         uuid    DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    uuid    REFERENCES profiles(id)  ON DELETE CASCADE,
  name       text    NOT NULL,
  price      numeric NOT NULL,
  enabled    boolean DEFAULT true,
  is_addon   boolean DEFAULT false,
  is_default boolean DEFAULT false,
  created_at timestamp DEFAULT now()
);

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own services" ON public.services;
CREATE POLICY "Users can manage own services"
  ON public.services
  FOR ALL
  USING (auth.uid() = user_id);

-- Allow the public booking page (unauthenticated) to read enabled services.
DROP POLICY IF EXISTS "Public can view enabled services" ON public.services;
CREATE POLICY "Public can view enabled services"
  ON public.services
  FOR SELECT
  USING (enabled = true);

-- ── Auto-seed default services when a new profile is created ─────────────────

CREATE OR REPLACE FUNCTION public.seed_default_services()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.services (user_id, name, price, enabled, is_addon, is_default) VALUES
    (NEW.id, 'Exterior Wash',      60,  true, false, true),
    (NEW.id, 'Interior Clean',     150, true, false, true),
    (NEW.id, 'Full Detail',        250, true, false, true),
    (NEW.id, 'Ceramic Coat Spray', 50,  true, false, true),
    (NEW.id, 'Engine Bay',         60,  true, false, true),
    (NEW.id, 'Pet Hair Removal',   50,  true, false, true),
    (NEW.id, 'Odor Elimination',   40,  true, false, true),
    (NEW.id, 'Air Freshener',      10,  true, true,  true);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_profile_created ON public.profiles;
CREATE TRIGGER on_profile_created
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.seed_default_services();
