-- Phase 1 employees: records + booking assignments
-- Run in Supabase SQL Editor.

-- Employee records
CREATE TABLE IF NOT EXISTS public.employees (
  id         UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID    NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name       TEXT    NOT NULL,
  phone      TEXT,
  email      TEXT,
  role       TEXT,
  pay_type   TEXT    NOT NULL DEFAULT 'hourly' CHECK (pay_type IN ('hourly', 'per_job')),
  pay_rate   NUMERIC NOT NULL DEFAULT 0,
  active     BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

CREATE POLICY "employees: owner all" ON public.employees
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Booking → employee assignments (many-to-many)
CREATE TABLE IF NOT EXISTS public.booking_employees (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id  UUID NOT NULL REFERENCES public.bookings(id)  ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES auth.users(id)       ON DELETE CASCADE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (booking_id, employee_id)
);

ALTER TABLE public.booking_employees ENABLE ROW LEVEL SECURITY;

CREATE POLICY "booking_employees: owner all" ON public.booking_employees
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
