-- v1.2 RevenueCat: Pro access = pro_expires_at in the future. Credits never expire.
-- RevenueCat app_user_id MUST be the Supabase auth user id (Purchases.logIn(user.id)).

alter table public.profiles add column pro_expires_at timestamptz;

create or replace function public.consume_scan() returns boolean language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid() for update;
  if not found then return false; end if;
  if p.pro_expires_at > now() then return true; end if;
  if p.scan_week_start < date_trunc('week', now())::date then
    update public.profiles set scans_used_week = 0, scan_week_start = date_trunc('week', now())::date where id = p.id;
    p.scans_used_week := 0;
  end if;
  if p.scans_used_week >= 3 then return false; end if;
  update public.profiles set scans_used_week = scans_used_week + 1 where id = p.id;
  return true;
end $$;

-- Atomic spend of one audit credit; returns false when none left.
create function public.consume_credit() returns boolean language sql security definer set search_path = '' as $$
  with u as (update public.profiles set credits = credits - 1 where id = auth.uid() and credits > 0 returning 1)
  select exists (select 1 from u);
$$;
revoke execute on function public.consume_credit() from public, anon;
grant execute on function public.consume_credit() to authenticated;

-- Applies one webhook event idempotently. Returns 'duplicate' | 'no_user' | 'ignored' | 'applied'.
create function public.apply_revenuecat_event(ev jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid;
  exp timestamptz := to_timestamp((ev->>'expiration_at_ms')::bigint / 1000.0);
  t text := ev->>'type';
  has_pro boolean := coalesce(ev->'entitlement_ids', '[]'::jsonb) ? 'pro';
  n int;
begin
  insert into public.revenuecat_events (event_id, app_user_id, type, payload)
  values (ev->>'id', coalesce(ev->>'app_user_id', ''), t, ev)
  on conflict (event_id) do nothing;
  if not found then return 'duplicate'; end if;

  -- first id among app_user_id, original_app_user_id, aliases that is an existing profile
  select p.id into uid from public.profiles p
  where p.id::text in (
    select ev->>'app_user_id' union select ev->>'original_app_user_id'
    union select jsonb_array_elements_text(coalesce(ev->'aliases', '[]'::jsonb)))
  limit 1;
  if uid is null then return 'no_user'; end if;

  if has_pro and t in ('CANCELLATION', 'EXPIRATION') then
    -- exact: refunds/expiry move the date backwards
    update public.profiles set pro_expires_at = exp,
      plan = case when exp > now() then 'pro' else 'free' end where id = uid;
  elsif has_pro and t in ('INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'SUBSCRIPTION_EXTENDED',
                          'TEMPORARY_ENTITLEMENT_GRANT', 'REFUND_REVERSED') then
    -- greatest(): a late-arriving old event never shortens access
    update public.profiles set pro_expires_at = greatest(pro_expires_at, exp),
      plan = case when greatest(pro_expires_at, exp) > now() then 'pro' else 'free' end where id = uid;
  elsif t = 'NON_RENEWING_PURCHASE' then
    n := case ev->>'product_id' when 'audit_credits_5' then 5 when 'audit_credits_20' then 20 else 0 end;
    if n = 0 then return 'ignored'; end if;
    update public.profiles set credits = credits + n where id = uid;
  else
    -- ponytail: TRANSFER and consumable refunds not handled; add when restore/refund flows ship.
    return 'ignored';
  end if;
  return 'applied';
end $$;
revoke execute on function public.apply_revenuecat_event(jsonb) from public, anon, authenticated;
