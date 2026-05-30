-- Tip tracking
alter table public.bookings add column if not exists tip numeric default 0;

-- Job time tracking
alter table public.bookings add column if not exists job_started_at timestamp;
alter table public.bookings add column if not exists job_ended_at   timestamp;
alter table public.bookings add column if not exists job_duration_minutes int;
