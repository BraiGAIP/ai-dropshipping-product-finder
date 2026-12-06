-- v1.1 core schema: AI Dropshipping Product Finder
-- Credits never expire (decision 2026-12-06). Free tier: 3 scans per ISO week.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro')),
  scans_used_week int not null default 0,
  scan_week_start date not null default date_trunc('week', now())::date,
  credits int not null default 0 check (credits >= 0),
  referral_code_used text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.referral_codes (
  code text primary key,
  creator_name text not null,
  rev_share_pct numeric(5,2) not null default 30,
  active boolean not null default true
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  source_url text not null unique,
  title text not null,
  niche text,
  image_url text,
  landed_cost numeric(10,2),
  suggested_price numeric(10,2),
  growth_7d numeric,
  growth_30d numeric,
  true_score jsonb,               -- {"t":0-100,"r":0-100,"u":0-100,"e":bool}
  scanned_at timestamptz not null default now()
);
create index on public.products (scanned_at desc);
create index on public.products (niche);

create table public.product_snapshots (
  product_id uuid not null references public.products(id) on delete cascade,
  captured_at timestamptz not null default now(),
  sales_est int,
  price numeric(10,2),
  primary key (product_id, captured_at)
);

create table public.user_saved_products (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  status text not null default 'saved' check (status in ('saved','imported')),
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.ad_hooks (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade, -- null = global
  hook text not null,
  angle text,
  model text,
  created_at timestamptz not null default now()
);

create table public.audits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  url text not null,
  result jsonb,
  credits_spent int not null default 1,
  created_at timestamptz not null default now()
);

create table public.store_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('shopify','tiktok_shop','autods','zendrop','cj')),
  shop_domain text,
  vault_secret_id uuid,           -- token lives in supabase vault, never in this table
  created_at timestamptz not null default now(),
  unique (user_id, platform, shop_domain)
);

create table public.imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id),
  connection_id uuid not null references public.store_connections(id) on delete cascade,
  external_id text,
  status text not null default 'pending' check (status in ('pending','done','failed')),
  error text,
  created_at timestamptz not null default now()
);

create table public.affiliate_clicks (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  partner text not null,
  clicked_at timestamptz not null default now(),
  converted boolean not null default false
);

create table public.revenuecat_events (
  event_id text primary key,      -- idempotency
  app_user_id text not null,
  type text not null,
  payload jsonb not null,
  received_at timestamptz not null default now()
);

-- updated_at
create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- auto-create profile on signup
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles (id) values (new.id); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- atomic free-tier scan gate; returns true if scan allowed
create function public.consume_scan() returns boolean language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid() for update;
  if not found then return false; end if;
  if p.plan = 'pro' then return true; end if;
  if p.scan_week_start < date_trunc('week', now())::date then
    update public.profiles set scans_used_week = 0, scan_week_start = date_trunc('week', now())::date where id = p.id;
    p.scans_used_week := 0;
  end if;
  if p.scans_used_week >= 3 then return false; end if;
  update public.profiles set scans_used_week = scans_used_week + 1 where id = p.id;
  return true;
end $$;
revoke execute on function public.consume_scan() from public, anon;
grant execute on function public.consume_scan() to authenticated;

-- RLS
alter table public.profiles enable row level security;
alter table public.referral_codes enable row level security;
alter table public.products enable row level security;
alter table public.product_snapshots enable row level security;
alter table public.user_saved_products enable row level security;
alter table public.ad_hooks enable row level security;
alter table public.audits enable row level security;
alter table public.store_connections enable row level security;
alter table public.imports enable row level security;
alter table public.affiliate_clicks enable row level security;
alter table public.revenuecat_events enable row level security; -- no policies: service role only

create policy "own profile read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "active codes read" on public.referral_codes for select to anon, authenticated using (active);
create policy "products read" on public.products for select to authenticated using (true);
create policy "snapshots read" on public.product_snapshots for select to authenticated using (true);
create policy "own saved" on public.user_saved_products for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "hooks read" on public.ad_hooks for select to authenticated using (user_id is null or (select auth.uid()) = user_id);
create policy "own audits read" on public.audits for select to authenticated using ((select auth.uid()) = user_id);
create policy "own connections read" on public.store_connections for select to authenticated using ((select auth.uid()) = user_id);
create policy "own connections delete" on public.store_connections for delete to authenticated using ((select auth.uid()) = user_id);
create policy "own imports read" on public.imports for select to authenticated using ((select auth.uid()) = user_id);
create policy "own clicks insert" on public.affiliate_clicks for insert to authenticated with check ((select auth.uid()) = user_id);
-- Writes to profiles/products/audits/imports/store_connections go through Edge Functions (service role).
