-- Availability overrides: blocked date ranges (vacations, holidays, one-off closures)
-- Run in Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.availability_overrides (
  id         UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID    NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date_start DATE    NOT NULL,
  date_end   DATE    NOT NULL,  -- same as date_start for a single day
  label      TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.availability_overrides ENABLE ROW LEVEL SECURITY;

-- Owner can read/write/delete their own overrides
CREATE POLICY "overrides: owner all" ON public.availability_overrides
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Public read — needed so the public booking page (anon key) can enforce blocks
CREATE POLICY "overrides: public select" ON public.availability_overrides
  FOR SELECT USING (true);
