-- v1.2 (Hans spec): entitlement `pro_access`, products pro_monthly / pro_annual / credits_5_pack.
-- user_subscriptions is the single source of truth for Pro access; profiles keeps credits + scan counter.

create table public.user_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  entitlement text not null default 'pro_access',
  status text not null check (status in ('active','cancelled','billing_issue','expired')),
  product_id text,
  store text,
  environment text,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.user_subscriptions enable row level security;
create policy "own subscription read" on public.user_subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);
-- no insert/update/delete policies: only the webhook (service role, security definer fn) writes

-- profiles.plan / profiles.pro_expires_at are now unused (Pro state lives in user_subscriptions).
-- Left in place on purpose (removing them needs a manual confirm); see docs/REVENUECAT_SETUP.md cleanup note.

create function public.has_pro(uid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_subscriptions s where s.user_id = uid and s.expires_at > now());
$$;
revoke execute on function public.has_pro(uuid) from public, anon, authenticated;

create or replace function public.consume_scan() returns boolean language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid() for update;
  if not found then return false; end if;
  if public.has_pro(p.id) then return true; end if;
  if p.scan_week_start < date_trunc('week', now())::date then
    update public.profiles set scans_used_week = 0, scan_week_start = date_trunc('week', now())::date where id = p.id;
    p.scans_used_week := 0;
  end if;
  if p.scans_used_week >= 3 then return false; end if;
  update public.profiles set scans_used_week = scans_used_week + 1 where id = p.id;
  return true;
end $$;

create or replace function public.apply_revenuecat_event(ev jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid;
  exp timestamptz := to_timestamp((ev->>'expiration_at_ms')::bigint / 1000.0);
  t text := ev->>'type';
  has_pro boolean := coalesce(ev->'entitlement_ids', '[]'::jsonb) ? 'pro_access';
  st text;
begin
  insert into public.revenuecat_events (event_id, app_user_id, type, payload)
  values (ev->>'id', coalesce(ev->>'app_user_id', ''), t, ev)
  on conflict (event_id) do nothing;
  if not found then return 'duplicate'; end if;

  select p.id into uid from public.profiles p
  where p.id::text in (
    select ev->>'app_user_id' union select ev->>'original_app_user_id'
    union select jsonb_array_elements_text(coalesce(ev->'aliases', '[]'::jsonb)))
  limit 1;
  if uid is null then return 'no_user'; end if;

  if t = 'NON_RENEWING_PURCHASE' then
    if ev->>'product_id' <> 'credits_5_pack' then return 'ignored'; end if;
    update public.profiles set credits = credits + 5 where id = uid;
    return 'applied';
  end if;
  if not has_pro then return 'ignored'; end if;

  st := case t
    when 'CANCELLATION' then 'cancelled'
    when 'EXPIRATION' then 'expired'
    when 'BILLING_ISSUE' then 'billing_issue'
    when 'INITIAL_PURCHASE' then 'active' when 'RENEWAL' then 'active' when 'UNCANCELLATION' then 'active'
    when 'SUBSCRIPTION_EXTENDED' then 'active' when 'TEMPORARY_ENTITLEMENT_GRANT' then 'active'
    when 'REFUND_REVERSED' then 'active' when 'PRODUCT_CHANGE' then 'active'
  end;
  if st is null then return 'ignored'; end if;  -- ponytail: TRANSFER etc. not handled yet

  insert into public.user_subscriptions as s (user_id, status, product_id, store, environment, expires_at)
  values (uid, st, ev->>'product_id', ev->>'store', ev->>'environment', exp)
  on conflict (user_id) do update set
    status = excluded.status,
    product_id = coalesce(excluded.product_id, s.product_id),
    store = excluded.store,
    environment = excluded.environment,
    -- CANCELLATION/EXPIRATION set the date exactly (refunds move it back); others never shorten access
    -- (PRODUCT_CHANGE/BILLING_ISSUE keep the current date)
    expires_at = case
      when t in ('CANCELLATION','EXPIRATION') then excluded.expires_at
      when t in ('PRODUCT_CHANGE','BILLING_ISSUE') then s.expires_at
      else greatest(s.expires_at, excluded.expires_at) end,
    updated_at = now();
  return 'applied';
end $$;
revoke execute on function public.apply_revenuecat_event(jsonb) from public, anon, authenticated;

-- live updates for the app's useSubscription hook (RLS applies to realtime)
alter publication supabase_realtime add table public.user_subscriptions, public.profiles;
