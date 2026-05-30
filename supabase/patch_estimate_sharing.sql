-- New columns on estimates
alter table public.estimates
  add column if not exists viewed_at   timestamp,
  add column if not exists approved_at timestamp,
  add column if not exists share_token text unique default gen_random_uuid()::text;

-- Back-fill share_token for any existing rows that got null
update public.estimates set share_token = gen_random_uuid()::text where share_token is null;

-- Anonymous users can read estimates via their share token
create policy "Public can view estimates by share token"
  on public.estimates for select to anon
  using (share_token is not null);

-- RPC: record that the client viewed the estimate (no-op if already set)
create or replace function public.record_estimate_view(p_token text)
returns void
language plpgsql
security definer
as $$
begin
  update public.estimates
  set viewed_at = now()
  where share_token = p_token and viewed_at is null;
end;
$$;

grant execute on function public.record_estimate_view(text) to anon;

-- RPC: atomically accept the estimate + create detailer notification
create or replace function public.accept_estimate(p_token text, p_client_name text)
returns json
language plpgsql
security definer
as $$
declare
  v_user_id uuid;
begin
  update public.estimates
  set status = 'accepted', approved_at = now()
  where share_token = p_token and status != 'accepted'
  returning user_id into v_user_id;

  if v_user_id is not null then
    insert into public.notifications (user_id, title, message, type)
    values (
      v_user_id,
      'Estimate Approved',
      format('Estimate approved by %s', p_client_name),
      'estimate_accepted'
    );
  end if;

  return json_build_object('success', v_user_id is not null);
end;
$$;

grant execute on function public.accept_estimate(text, text) to anon;
