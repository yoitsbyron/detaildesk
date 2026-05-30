ALTER TABLE public.condition_reports
  ADD COLUMN IF NOT EXISTS vehicle_type text NOT NULL DEFAULT 'sedan';
