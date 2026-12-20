# Session Report — AI Dropshipping Product Finder

| Field | Value |
|---|---|
| **Report date** | 2026-12-20 |
| **Covers** | All Claude sessions 2026-12-06 → 2026-12-20 (v1.0 – v1.3 shipped, v1.4 prep) |
| **Owner** | Brai Oy — Hans Ekholm |
| **Repo** | https://github.com/BraiGAIP/ai-dropshipping-product-finder (private), branch `main` |
| **Drive** | Folder "AI Dropshipping Product Finder" (id `1nvwlkqIsoeCN92UlnsX49iimnI9YdRqX`) |
| **Business plan** | `BUSINESS_PLAN.md` v1.3 (living document) |
| **Next agent** | Read `HANDOFF_CHATGPT.md` first |

---

## 1. Executive summary

The app is a mobile-first AI product-research tool for dropshippers. It finds TikTok Shop products with 7–30 day sales spikes and ranks them with the **TRUE method** (Trending, Relevant, Unique, plus an **Economics gate**: retail ≥ 3× landed cost).

**State on 2026-12-20:**

| Area | Status |
|---|---|
| Business plan, unit economics, affiliate model | ✅ v1.3, figures verified 2026-12-06 |
| Supabase backend (schema, RLS, RPCs, webhook) | ✅ Live in project `roeqjtorlmlyaursqojh` (Stockholm). Migrations 0001–0005 applied. |
| Monetization (RevenueCat) | ✅ Code done. ⏳ Dashboard setup and products in the stores still to do. |
| Mobile app (Expo) | ✅ Paywall, feature gate and product feed screens done. Type-check clean, bundles for iOS and Android. ❌ No auth screens yet. |
| Market data source | ⏳ FastMoss chosen. Licence and trial still pending (see §6). |
| TRUE scoring pipeline (v1.4) | ❌ Not started. Blocked on data licence; can be prototyped with synthetic data. |
| Web portal, import drawer, ad hooks | ❌ Roadmap v1.5–v1.6 |

**Main blocker:** we have no licensed TikTok Shop data yet. The feed UI works, but `scanned_products` is empty in production.

---

## 2. Timeline of work

| Date | Version | Work done |
|---|---|---|
| 2026-12-06 | v1.0 | Wrote BUSINESS_PLAN.md (fees and affiliate payouts verified against vendor pages). Chose Expo over Capacitor. Wrote `scripts/sync_project_state.py` and `docs/DB_SCHEMA_NEXT_STEPS.md`. |
| 2026-12-06 | v1.1 | Created Supabase project in eu-north-1. Paused the OpenSEO project to stay within the free plan's 2-project limit. Core schema `0001_core.sql` (11 tables, RLS, `consume_scan`). `0002` revokes execute on trigger functions. Decision: credit packs never expire. |
| 2026-12-06 | v1.2 | RevenueCat monetization to Hans's spec: entitlement `pro_access`; products `pro_monthly` $19.99, `pro_annual` $199.99, `credits_5_pack` $9.99. `user_subscriptions` table, idempotent webhook processing, Edge Function `revenuecat-webhook`. Expo app shell with `useSubscription`, `PaywallScreen`, `FeatureGateModal`. PR #1 merged. |
| 2026-12-06 | v1.3 | Product feed: `ProductFeedScreen`, `ProductCard`, `FilterDrawer`, `useProductFeed`. `products` renamed to `scanned_products`. Server-side tier locking via `get_feed()` and `unlock_product()`. PR #2 merged. |
| 2026-12-06 | v1.4 prep | Researched data sources (`docs/DATA_SOURCES_v1.4.md`). Sent licence and trial request to FastMoss from hans@caars.fi. |
| 2026-12-09 | — | ChatGPT added a 5-point screen for winning products (Drive: `2026-12-09-winning-products-hakukriteerit.md`), including a v1.4 spec change (see §7). |
| 2026-12-15 | — | FastMoss support replied and handed the request to John Li (US Market Strategy Manager). Discount code PC1170. Licence questions not yet answered. |
| 2026-12-20 | — | Set up an inbox check for the FastMoss reply every 2 hours (Claude). Wrote this report and the ChatGPT handoff. Added `DATA_SOURCES_v1.4.md` and README to the repo. |

---

## 3. Architecture (as built)

```
Expo app (iOS/Android)                         RevenueCat ── App Store / Google Play
  useSubscription ── Purchases.logIn(supabase uid) ──┘   │ webhook (Authorization header)
  useProductFeed ── rpc get_feed / unlock_product        ▼
        │                                      Edge Function revenuecat-webhook
        ▼                                        └─ rpc apply_revenuecat_event (idempotent)
Supabase Postgres (RLS everywhere)
  profiles · user_subscriptions · revenuecat_events · scanned_products · product_snapshots
  product_unlocks · user_saved_products · ad_hooks · audits · store_connections · imports
  affiliate_clicks · referral_codes
Realtime: postgres_changes on user_subscriptions; broadcast topic 'feed' event 'new_product'
```

### 3.1 Database objects

| Object | Purpose |
|---|---|
| `profiles` | One row per auth user (trigger-created). `credits`, `scans_used_week`, `scans_week`. `plan` and `pro_expires_at` are **unused leftovers**; never read them. |
| `user_subscriptions` | Pro truth. `status`, `expires_at`, `product_id`. Pro = `expires_at > now()`. |
| `revenuecat_events` | Idempotency log keyed on event id. RLS on, no policies (service role only). This is intentional. |
| `scanned_products` | Global product catalogue, shared by all users: `source`, `source_url` (unique), `title`, `niche` (`health_beauty`/`pets`/`kids`/`smart_gadgets`), `images[]`, `landed_cost`, `suggested_price`, generated `profit`, `growth_7d`, `growth_30d`, `true_score` jsonb `{t,r,u,e}`, `true_score_total` 0–100, `fulfillment` (`usa`/`eu`/`china`), `scanned_at`. |
| `product_snapshots` | `(product_id, captured_at, sales_est, price)` history for trend calculation. Not used yet. |
| `product_unlocks` | Which locked products a free user has unlocked. |
| `has_pro(uid)` | Returns true if the user has an active subscription. |
| `consume_scan()` | Free tier: 3 per ISO week. Pro: unlimited. |
| `consume_credit()` | Spends 1 credit (deep-dive audit). |
| `apply_revenuecat_event(jsonb)` | Handles INITIAL_PURCHASE, RENEWAL, CANCELLATION, EXPIRATION, NON_RENEWING_PURCHASE (`credits_5_pack` adds 5 credits), and others. |
| `get_feed(...)` | Feed RPC. For locked rows it nulls title, costs, profit, source URL and extra images. 20 rows per page, max 50. |
| `unlock_product(pid)` | Spends a weekly scan to unlock one product. Free for Pro users. |
| `broadcast_new_product()` | Trigger that broadcasts `{id, niche}` to topic `feed`. |

Self-tests live in `supabase/tests/`. Run each one as a single `DO` block; it ends with `raise exception 'RESULT: …'`, so every change is rolled back. Last results (2026-12-06):

- revenuecat: `applied,duplicate,active,applied,true,applied,cancelled,true,applied,expired,false,applied,5,ignored,no_user` ✅
- product_feed: `4,true,Locked product,,true,true,false,Gadget A,23.49,true,true,false,1,1,Kid C` ✅

### 3.2 Mobile app (`mobile/`)

Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6. Main libraries: `react-native-purchases` v12 (+ `-ui`), `@supabase/supabase-js`, AsyncStorage, `expo-blur`, `@react-native-community/slider`. Styling uses StyleSheet (not NativeWind). Lists use FlatList (not FlashList).

| File | What it does |
|---|---|
| `App.tsx` | Shell. Currently renders the feed. No auth yet. |
| `src/lib/supabase.ts` | Supabase client with AsyncStorage session. |
| `src/lib/revenuecat.ts` | Configures the SDK with platform keys; `logIn(userId)`. |
| `src/hooks/useSubscription.ts` | RevenueCat listener (instant) plus Supabase Realtime (server truth). Exposes `isPro`, `credits`, `purchase`, `restore`. |
| `src/hooks/useProductFeed.ts` | `get_feed` paging, 60 s cache per filter set, optimistic wishlist, `unlock()`, realtime "N new products" counter. |
| `src/screens/PaywallScreen.tsx` | Monthly/annual/credits packages from RevenueCat offerings; restore purchases. |
| `src/screens/ProductFeedScreen.tsx` | Header tier badge, tabs (All · Trending Now · 4 niches), infinite scroll, pull-to-refresh, new-products banner. |
| `src/components/ProductCard.tsx` | Gallery; TRUE badge (green > 85, yellow 70–84, red < 70); 7d growth badge; cost → retail → profit bar with ×-multiple (yellow if < 3×); 1-Click Import, Ad Spy, wishlist; blur for locked cards. |
| `src/components/FilterDrawer.tsx` | Sliders for min profit, TRUE score and 7d growth; USA/EU/China toggles. |
| `src/components/FeatureGateModal.tsx` | "Out of free scans" modal that leads to the paywall. |

Checks: `npx tsc --noEmit` is clean. `npx expo export` bundled for Android (v1.2) and iOS (v1.3). The app has **not** been run on a device; it needs a dev build because RevenueCat requires native code.

---

## 4. Decisions log

| # | Decision | By | Date |
|---|---|---|---|
| D1 | Expo (React Native) over Capacitor | Claude, accepted by Hans | 12-06 |
| D2 | New Supabase project in Stockholm (eu-north-1); OpenSEO paused | Hans | 12-06 |
| D3 | Credit packs never expire | Hans | 12-06 |
| D4 | RevenueCat entitlement `pro_access`; prices $19.99 / $199.99 / $9.99 (5 credits) | Hans | 12-06 |
| D5 | Free tier = 3 scans/unlocks per ISO week | Plan | 12-06 |
| D6 | Products are scanned **once globally** and shared by all users | Plan | 12-06 |
| D7 | Unused `profiles` columns are kept; Hans drops them manually if wanted | Hans | 12-06 |
| D8 | FastMoss is the primary data source; EchoTik is the fallback; Kalodata avoided (ToS bans AI use); Apify for prototyping only | Hans approved | 12-06 |
| D9 | Claude may merge PRs when Hans says "yhdistä" | Hans | 12-06 |
| D10 | Docs in English, chat in Finnish | Hans | 12-06 |
| D11 | Two hard gates per candidate: retail ≥ 3× landed cost **and** pre-ad contribution ≥ 50%. TRUE score ranks candidates but never overrides a gate. | ChatGPT spec, in Drive | 12-09 |

---

## 5. Open items and known issues

| # | Item | Owner | Notes |
|---|---|---|---|
| O1 | FastMoss licence answers and API credentials | Hans / FastMoss | See §6 |
| O2 | RevenueCat dashboard: create products, entitlement, offering; set webhook URL and secret `REVENUECAT_WEBHOOK_AUTH` | Hans | Steps in `docs/REVENUECAT_SETUP.md` |
| O3 | App Store Small Business Program enrolment (15% fee) | Hans | Before launch |
| O4 | Optional: `alter table public.profiles drop column plan, drop column pro_expires_at;` | Hans, in SQL editor | Agents must not run destructive SQL |
| O5 | Auth screens (sign-in / sign-up) and `Purchases.logIn` on login | Next dev | v1.6, needed before beta |
| O6 | Feed filter leak: a free user can learn whether a locked product passes a filter threshold | Known, accepted | Fix with coarse buckets if it matters |
| O7 | Supabase security advisor warnings: authenticated users can execute the security-definer RPCs | Accepted | Each RPC is scoped to `auth.uid()` |
| O8 | Supabase SQL calls timed out repeatedly on 2026-12-19 although the project reported healthy | Watch | Retry. If it persists, check the dashboard. |
| O9 | Drive has old duplicate copies of BUSINESS_PLAN.md and REVENUECAT_SETUP.md | Hans | Current file ids are listed in §8 |

---

## 6. FastMoss status (data licence)

- 2026-12-06: request sent from **hans@caars.fi** to support@fastmoss.com, subject "API trial and data licence – AI Dropshipping Product Finder (Brai Oy)". It asked for a trial quota (~800 calls/day) and written confirmation that we may:
  1. store API data, including history;
  2. show derived metrics to paying users;
  3. process the data with an LLM (Claude).
- 2026-12-15: support replied. They referred us to the website terms and looped in **John Li** (US Market Strategy Manager, CC'd on the thread). Discount code **PC1170**.
- 2026-12-20: still no message from John Li. Claude is checking the inbox every 2 hours.
- **Suggested next step if there is still no reply by 2026-12-22:** send a short follow-up to John Li in the same thread. If FastMoss refuses or prices are unworkable, contact EchoTik (100 free test requests).

---

## 7. v1.4 specification (ready to build)

**Goal:** fill `scanned_products` daily with scored candidates.

1. **Ingestion** (Edge Function `scan-products`, daily cron): call the FastMoss product list and sales-trend endpoints per niche and market. Upsert into `scanned_products` on `source_url`. Write one `product_snapshots` row per product per day.
2. **Economics** (deterministic SQL or TypeScript, not the LLM). New columns:
   - `retail_multiple = suggested_price / landed_cost`
   - `pre_ad_contribution_pct = (net_sales − landed_cost − payment_fees − returns_reserve − other_variable) / net_sales`
   - `evidence` jsonb: source, country, date, evidence type
   - `decision`: `reject` / `awaiting_evidence` / `shortlist`, plus `decision_reason`
   - A missing input stays **null, never 0**. If a cost is missing, the decision is `awaiting_evidence`.
3. **UI rename:** show `profit` as **"Gross spread"**. Keep the column for compatibility. Never label it contribution margin.
4. **Gates:** `shortlist` only if `retail_multiple ≥ 3` **and** `pre_ad_contribution_pct ≥ 0.50`.
5. **TRUE scoring** (Claude API): T comes from the 7d/30d growth of the same SKU in the same country against the previous equal-length period, with no growth % from a zero base. R, U and E come from the LLM with a short rationale. `true_score_total` is used for ranking only.
6. **Synthetic test cases** (must pass):
   - price $60, cost $20 → passes 3×;
   - cost $21 → fails 3×, even if contribution is above 50%;
   - cost $20 with a 20% returns reserve and fees of 3% + $0.30 → contribution 43.2% → fails;
   - missing cost → `awaiting_evidence`.
7. **Do not** commit FastMoss data, supplier images or real rows to the repo, even though it is private, until the licence allows it.

Source: Drive `2026-12-09-winning-products-hakukriteerit.md` (Finnish, id `1QD7JDcTPyUsirb7mv0xU4CJ5MZoZhppG`) and `docs/DATA_SOURCES_v1.4.md`.

---

## 8. Where everything is

**GitHub** `BraiGAIP/ai-dropshipping-product-finder`, `main`:
`README.md`, `HANDOFF_CHATGPT.md`, `BUSINESS_PLAN.md`, `docs/` (this report, DATA_SOURCES_v1.4, REVENUECAT_SETUP, DB_SCHEMA_NEXT_STEPS), `supabase/migrations/0001–0005`, `supabase/functions/revenuecat-webhook/`, `supabase/tests/`, `mobile/`, `scripts/sync_project_state.py`.

**Google Drive** folder `1nvwlkqIsoeCN92UlnsX49iimnI9YdRqX`. Current files:

| File | Id |
|---|---|
| 00_START_HERE_CHATGPT.md (handoff) | see Drive, created 2026-12-20 |
| SESSION_REPORT_2026-12-20.md | see Drive, created 2026-12-20 |
| BUSINESS_PLAN.md v1.3 | `1lrTqoI-VANnGatBh4FMwRfIlu6fuUmos` |
| DATA_SOURCES_v1.4.md | `1nX2GwIRIY6tUKDjSQi2YOSo4qzKuw8Ux` |
| REVENUECAT_SETUP.md | `1IxQgpJcDIkFXKfjMrh-UfW3VhcO2QzYl` |
| DB_SCHEMA_NEXT_STEPS.md | `1rRHM7VkrNtystXbVxBQGzZs08kOr5KaL` |
| sync_project_state.py | `1nLs2JJIweGBA-Mi1BjHegEnA16cROy47` |
| 0001_core.sql / 0002 | `1H7lCIeH9E0ibOLG0Mckv53LuIel8MaVc` / `1R5s_ZQCCXdfj28y2wGp9NFK35Au_7Q_8` |
| Winning-product screen (FI) | `1QD7JDcTPyUsirb7mv0xU4CJ5MZoZhppG` |
| Shopata NotebookLM research (FI) | `1EvpxiALAxii8C2xD5LGhcXaxgjxKUy88` |
| Project overview (original brief) | `1WFDFlt-yBQs4wKAtRAmNNjyKgmosaGzj` |

Older BUSINESS_PLAN.md and REVENUECAT_SETUP.md copies in the folder (ids `1iGKpu…`, `1UAkmX…`, `1itxTw…`, `1swWBP…`, `17sHlF…`) are **outdated**.

**Supabase:** project ref `roeqjtorlmlyaursqojh`, region eu-north-1, URL `https://roeqjtorlmlyaursqojh.supabase.co`. The org is on the free plan with a 2-active-project limit.

**Email:** FastMoss thread is in Gmail **hans@caars.fi** (not hans@brai.fi).
