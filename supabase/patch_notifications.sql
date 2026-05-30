-- Notifications table
create table if not exists public.notifications (
  id         uuid default gen_random_uuid() primary key,
  user_id    uuid references profiles(id) on delete cascade,
  title      text not null,
  message    text,
  type       text,
  read       boolean default false,
  booking_id uuid references bookings(id) on delete set null,
  created_at timestamp default now()
);

alter table public.notifications enable row level security;

create policy "Users can manage own notifications"
  on public.notifications for all
  using (auth.uid() = user_id);

-- Index for fast unread queries per user
create index if not exists notifications_user_unread
  on public.notifications (user_id, read, created_at desc);
