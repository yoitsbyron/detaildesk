create table if not exists public.inventory (
  id                 uuid        default gen_random_uuid() primary key,
  user_id            uuid        references profiles(id) on delete cascade,
  name               text        not null,
  category           text,
  quantity           numeric     not null default 0,
  unit               text,
  low_stock_threshold numeric,
  created_at         timestamp   default now()
);

alter table public.inventory enable row level security;

create policy "Users can manage own inventory"
  on public.inventory for all
  using (auth.uid() = user_id);
