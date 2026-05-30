-- Run in Supabase SQL Editor.
ALTER TABLE public.job_photos ADD COLUMN IF NOT EXISTS caption text;
