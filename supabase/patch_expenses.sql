create table if not exists public.expenses (
  id          uuid default gen_random_uuid() primary key,
  user_id     uuid references profiles(id) on delete cascade,
  date        date not null,
  category    text not null,
  description text,
  amount      numeric not null,
  receipt_url text,
  created_at  timestamp default now()
);

alter table public.expenses enable row level security;

create policy "Users can manage own expenses"
  on public.expenses for all
  using (auth.uid() = user_id);

create index if not exists expenses_user_date
  on public.expenses (user_id, date desc);
