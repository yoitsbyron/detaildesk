-- Phase 2: per-employee hours tracking on booking_employees join table
ALTER TABLE public.booking_employees
  ADD COLUMN IF NOT EXISTS hours_worked NUMERIC;
