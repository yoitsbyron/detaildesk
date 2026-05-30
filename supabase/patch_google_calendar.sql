-- Add Google Calendar OAuth token storage to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS google_calendar_token JSONB;
