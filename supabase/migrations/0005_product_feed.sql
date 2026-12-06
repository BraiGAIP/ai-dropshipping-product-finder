-- v1.3 Product Feed. Requires 0004 (has_pro, user_subscriptions).
-- Free users: feed rows are locked (no title, costs, source) until unlocked; each unlock uses 1 of 3 weekly scans.

alter table public.products rename to scanned_products;
alter table public.scanned_products
  add column images text[] not null default '{}',
  add column fulfillment text check (fulfillment in ('usa','eu','china')),
  add column true_score_total int check (true_score_total between 0 and 100),
  add column profit numeric(10,2) generated always as (suggested_price - landed_cost) stored;
alter table public.scanned_products
  add constraint scanned_products_niche_check check (niche in ('health_beauty','pets','kids','smart_gadgets'));
create index on public.scanned_products (true_score_total desc nulls last);
create index on public.scanned_products (growth_7d desc nulls last);

-- Direct table reads only for Pro; everyone else goes through get_feed().
alter policy "products read" on public.scanned_products using (public.has_pro((select auth.uid())));

create table public.product_unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.scanned_products(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
alter table public.product_unlocks enable row level security;
create policy "own unlocks read" on public.product_unlocks for select to authenticated using ((select auth.uid()) = user_id);

-- Unlock one product for a free user (uses a weekly scan). Pro / already unlocked: true without cost.
create function public.unlock_product(pid uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return false; end if;
  if public.has_pro(auth.uid()) then return true; end if;
  if exists (select 1 from public.product_unlocks where user_id = auth.uid() and product_id = pid) then return true; end if;
  if not public.consume_scan() then return false; end if;
  insert into public.product_unlocks (user_id, product_id) values (auth.uid(), pid);
  return true;
end $$;
revoke execute on function public.unlock_product(uuid) from public, anon;
grant execute on function public.unlock_product(uuid) to authenticated;

create function public.get_feed(
  p_niche text default null,          -- null = all
  p_min_profit numeric default 0,
  p_min_score int default 0,
  p_min_growth_7d numeric default null,
  p_fulfillment text[] default null,  -- null = any
  p_sort text default 'score',        -- 'score' | 'growth' (Trending Now)
  p_limit int default 20,
  p_offset int default 0
) returns table (
  id uuid, locked boolean, saved boolean, title text, niche text, images text[],
  true_score_total int, true_score jsonb, growth_7d numeric, growth_30d numeric,
  landed_cost numeric, suggested_price numeric, profit numeric, fulfillment text,
  source_url text, scanned_at timestamptz
) language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as uid, public.has_pro(auth.uid()) as pro)
  select
    p.id,
    not (me.pro or u.product_id is not null) as locked,
    s.product_id is not null as saved,
    case when me.pro or u.product_id is not null then p.title else 'Locked product' end,
    p.niche,
    case when me.pro or u.product_id is not null then p.images else p.images[1:1] end,  -- 1 teaser image (blurred in app)
    p.true_score_total,
    case when me.pro or u.product_id is not null then p.true_score end,
    p.growth_7d, p.growth_30d,
    case when me.pro or u.product_id is not null then p.landed_cost end,
    case when me.pro or u.product_id is not null then p.suggested_price end,
    case when me.pro or u.product_id is not null then p.profit end,
    p.fulfillment,
    case when me.pro or u.product_id is not null then p.source_url end,
    p.scanned_at
  from public.scanned_products p
  cross join me
  left join public.product_unlocks u on u.product_id = p.id and u.user_id = me.uid
  left join public.user_saved_products s on s.product_id = p.id and s.user_id = me.uid
  where me.uid is not null
    and (p_niche is null or p.niche = p_niche)
    and coalesce(p.profit, 0) >= p_min_profit      -- filters run on real values server-side; nothing leaks back
    and coalesce(p.true_score_total, 0) >= p_min_score
    and (p_min_growth_7d is null or p.growth_7d >= p_min_growth_7d)
    and (p_fulfillment is null or p.fulfillment = any (p_fulfillment))
  order by
    case when p_sort = 'growth' then p.growth_7d end desc nulls last,
    p.true_score_total desc nulls last,
    p.id
  -- ponytail: offset paging; switch to keyset (score, id) if the catalog passes ~10k rows
  limit least(p_limit, 50) offset p_offset;
$$;
revoke execute on function public.get_feed(text, numeric, int, numeric, text[], text, int, int) from public, anon;
grant execute on function public.get_feed(text, numeric, int, numeric, text[], text, int, int) to authenticated;

-- "N new products" banner: broadcast id + niche only (no sensitive fields) on topic 'feed'.
create function public.broadcast_new_product() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('id', new.id, 'niche', new.niche), 'new_product', 'feed', false);
  return null;
end $$;
revoke execute on function public.broadcast_new_product() from public, anon, authenticated;
create trigger scanned_products_broadcast after insert on public.scanned_products
  for each row execute function public.broadcast_new_product();
