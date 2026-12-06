# v1.1 — Supabase DB Schema: Next Steps

## Decisions needed from Hans
1. **Supabase project:** new project under Brai Oy org, or reuse an existing one? Region: **eu-north-1 (Stockholm)** recommended (GDPR, Finland).
2. **Scan model:** confirm products are scanned **globally once** and shared (cheaper), with per-user filters on top.
3. **Credit packs:** do credits expire? (Recommend: no.)

## Draft table set (v1.1)

| Table | Key columns | RLS |
|---|---|---|
| `profiles` | `id uuid PK = auth.users.id`, `plan text check (plan in ('free','pro'))`, `scans_used_week int`, `credits int`, `referral_code_used text` | owner read; writes via Edge Functions only |
| `products` | `id`, `source`, `source_url`, `title`, `niche`, `landed_cost numeric`, `suggested_price numeric`, `growth_7d numeric`, `growth_30d numeric`, `true_score jsonb {t,r,u,e}`, `scanned_at` | read for authenticated; write service role |
| `product_snapshots` | `product_id FK`, `captured_at`, `sales_est int`, `price numeric` | read authenticated |
| `user_saved_products` | `user_id`, `product_id`, `status ('saved','imported')` | owner only |
| `ad_hooks` | `product_id`, `user_id null`, `hook text`, `angle text`, `model text` | owner or global (user_id null) |
| `audits` | `user_id`, `url`, `result jsonb`, `credits_spent int` | owner only |
| `store_connections` | `user_id`, `platform ('shopify','tiktok_shop','autods','zendrop')`, `vault_secret_id uuid` | owner read (no token exposure) |
| `imports` | `user_id`, `product_id`, `connection_id`, `external_id`, `status`, `error` | owner only |
| `affiliate_clicks` | `user_id`, `partner`, `clicked_at`, `converted bool` | owner insert; admin read |
| `referral_codes` | `code PK`, `creator_name`, `rev_share_pct numeric` | public read of active codes |
| `revenuecat_events` | `event_id PK`, `app_user_id`, `type`, `payload jsonb` | service role only (idempotent webhook log) |

## Build order
1. Create project + enable `pgcrypto`, `pg_cron`, Vault.
2. Migration `0001_core.sql`: tables above + RLS policies + `updated_at` triggers.
3. Function `consume_scan(user_id)`: enforces 3 free scans/week atomically.
4. Edge Function `revenuecat-webhook` → updates `profiles.plan` (feeds v1.2).
5. Generate TS types (`supabase gen types`) for the Expo app.
6. Run Supabase security advisors; then bump plan to **v1.1** and run `sync_project_state.py`.
