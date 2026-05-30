-- Add reminder_sent flag to bookings so each customer only gets one 24hr reminder
alter table public.bookings
  add column if not exists reminder_sent boolean not null default false;
