alter table public.profiles add column if not exists working_days jsonb default '["mon","tue","wed","thu","fri","sat"]'::jsonb;
alter table public.profiles add column if not exists working_hours jsonb default '{"start":"08:00","end":"18:00"}'::jsonb;
alter table public.profiles add column if not exists buffer_minutes int default 30;
alter table public.profiles add column if not exists booking_window_days int default 30;
