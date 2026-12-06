# AI Dropshipping Product Finder — Living Master Business Plan

| Field | Value |
|---|---|
| **Version** | 1.3 |
| **Status** | Living document (auto-synced to GitHub + Google Drive) |
| **Owner** | Brai Oy — Hans Ekholm |
| **Last updated** | 2026-12-06 |
| **Web portal** | `ai-product-finder.brai.fi` |

> Figures tagged **[VERIFIED 2026-12]** were checked against the vendor's own page on 2026-12-06. Figures tagged **[EST]** are planning assumptions to be replaced with real data.

---

## 1. Executive Summary

**Vision:** Every independent merchant has an AI product researcher in their pocket.

**Mission:** Cut product research from days to minutes by turning live market signals into validated, import-ready products.

**Core problem:** Dropshipping merchants spend **20+ hours/week [EST, to validate in user interviews]** manually scrolling TikTok, AliExpress and ad libraries to find products. Most picks are late (trend already saturated) or low-margin.

**Solution:** A mobile-first AI agent that:
1. Scans **7–30 day sales spikes** across TikTok Shop and supplier feeds.
2. Scores every product with the **TRUE Method**:
   - **T**rending — positive 7d and 30d sales growth curve.
   - **R**elevant — solves a daily pain point in high-demand niches (Health/Beauty, Pets, Kids, Smart Gadgets).
   - **U**nique — not easily found in mainstream retail.
   - **E**conomics *(enforced gate)* — landed cost × **3** ≤ realistic retail price (≥ 3x margin rule).
3. Auto-generates **video ad angles / hooks** for each winner.
4. **1-click imports** the product to Shopify or TikTok Shop via a fulfillment partner (AutoDS / Zendrop / CJ).

**Target users:** Beginner-to-intermediate dropshippers (0–$50k/mo GMV), TikTok Shop sellers, side-hustlers. Primary markets: US, UK, EU, AU/NZ, CA (highest affiliate payouts, see §2B).

---

## 2. Dual Monetization & Unit Economics

### Stream A — In-App SaaS Subscriptions (RevenueCat + Apple IAP + Google Play Billing)

| Tier | Price | Includes |
|---|---|---|
| **Free** | $0 | 3 TRUE scans/week, basic metrics (trend score, est. margin) |
| **Pro Monthly** (`pro_monthly`) | **$19.99/mo** (test range $19.99–$29.99) | Unlimited TRUE scans, 1-click import (Shopify / TikTok Shop), Ad Spy, AI Video Hook Generator |
| **Pro Annual** (`pro_annual`) | **$199.99/yr** (~17% off monthly) | Same as Pro; improves cash flow and retention |
| **Credit Pack** (`credits_5_pack`, consumable IAP) | 5 credits $9.99, never expire | Deep-dive audit of a single viral product URL (supplier match, margin, saturation, ad angles) |

**Platform fees [VERIFIED 2026-12]:**
- **Apple:** 15% via App Store Small Business Program (< $1M/yr proceeds) — enroll Brai Oy before launch. Standard 30% (26% EU) otherwise; 15% after a subscriber's first paid year.
- **Apple EU (from 2026-10-01):** alternative in-app processor 20%/10% reduced; linked web checkout 15%/10% reduced → web checkout via `ai-product-finder.brai.fi` is a margin lever for EU users.
- **Google Play:** 15% on auto-renewing subscriptions from day one.
- **RevenueCat:** free until **$2.5K monthly tracked revenue (MTR)**, then **1% of MTR** (Pro plan).

**Unit economics per Pro subscriber / month (monthly plan):**

| Line | Value | Basis |
|---|---|---|
| Gross price | $19.99 | Plan price |
| Store fee (15%) | –$3.00 | [VERIFIED] SBP / Play |
| RevenueCat (1%) | –$0.20 | [VERIFIED] above $2.5K MTR |
| AI inference + data APIs | –$3.00 | [EST] ~150 scans/mo; cache shared scans across users |
| Supabase / infra | –$0.30 | [EST] |
| **Contribution margin** | **≈ $13.49 (67%)** | [EST] |

**Targets [EST]:** free→paid conversion 3–5%; monthly churn ≤ 8%; LTV ≈ $13.49 / 0.08 ≈ **$169**; target blended CAC ≤ **$48** (LTV:CAC ≥ 3.5). Price test: $24.99 / $29.99 via RevenueCat Experiments once traffic allows.

### Stream B — Partner Affiliate Engine

Every "1-click import" and store-setup flow routes through partner sign-ups with Brai Oy's affiliate links.

| Partner | Payout | Recurring? | Status |
|---|---|---|---|
| **Shopify Affiliate Program** (via Impact) | **$150** per full-price referral (US, CA, UK, most of EU, AU/NZ, JP, ME); **$25** other regions. Basic/Grow/Advanced only | **No — one-time**, paid after first full-price month | [VERIFIED 2026-12] |
| **AutoDS** | **20%** of each referred user's subscription | **Yes, up to 3 months** | [VERIFIED 2026-12] |
| **Zendrop** | **$25** per signup | Not stated | [VERIFIED 2026-12] |
| **USAdrop** | Not published — terms on application | Unknown | Contact needed |
| **CJ Dropshipping / Spocket / DSers** | TBD | TBD | Research in v1.1 |

> **Correction vs. original brief:** "recurring Shopify commission" and "10–30% monthly SaaS + order overrides" are **not** what the public programs offer today. Shopify pays once; AutoDS recurs for 3 months only. Higher or lifetime rates require negotiated partner deals → **action: approach AutoDS, Zendrop and USAdrop partner teams for custom tiers once we reach ~500 active users.**

**Affiliate revenue model [EST]:** if 10% of new Pro users open a new Shopify store via our link (tier-1 markets) and 30% connect AutoDS:
- Per 1,000 new Pro users: 100 × $150 + 300 × (20% × ~$27 × 3) ≈ **$15,000 + $4,860 ≈ $19,900 one-off**, i.e. ~**$20 extra per acquired Pro user** — lowers effective CAC by about a third.

**Compliance:** clear in-app affiliate disclosure (FTC / EU UCPD); never auto-enroll users.

---

## 3. Ecosystem & Integration Partners

| Layer | Partner / API | Purpose | Access notes |
|---|---|---|---|
| Store platforms | **Shopify Admin API** (Partner app) | 1-click product import | Public app requires Shopify app review |
| | **TikTok Shop Partner API** | Product listing / import | Requires TikTok Shop Partner Center app approval; region-limited |
| Fulfillment & sourcing | **AutoDS API**, **Zendrop**, **CJ Dropshipping API**, **AliExpress Open Platform** | Supplier match, landed cost, push-to-store | CJ & AliExpress have open developer APIs; AutoDS/Zendrop access via partnership |
| Market signals | TikTok Shop sales data (3rd-party: e.g. Kalodata / FastMoss-type providers), **DataForSEO / OpenSEO**, Google Trends | 7/30-day spike detection, search demand | **Risk:** no official public API exposes competitors' TikTok Shop sales → license a data provider; avoid ToS-violating scraping |
| AI | **Claude API** (primary: scoring, hooks) / OpenAI (fallback) | TRUE scoring, ad angles, video hook scripts | Route cheap model for bulk scoring, top model for final audit |
| Payments | **RevenueCat** + Apple IAP + Google Play Billing (+ Stripe for EU web checkout) | Subscriptions & credit packs | Entitlement `pro_access`; products `pro_monthly`, `pro_annual`, `credits_5_pack` |

---

## 4. Technical Architecture & Stack

**Decision (v1.0): Expo (React Native) over Capacitor** — first-class RevenueCat SDK (`react-native-purchases`), EAS builds/OTA updates, one TypeScript codebase shared with the web portal.

```
┌──────────────────────┐   ┌──────────────────────────┐
│ Expo app (iOS/Android)│   │ Web portal (Next.js +     │
│ RevenueCat SDK        │   │ Tailwind) ai-product-     │
│ MMKV/SQLite cache     │   │ finder.brai.fi (auth,     │
└─────────┬────────────┘   │ landing, EU web checkout) │
          │ Supabase JS     └────────────┬─────────────┘
          ▼                              ▼
┌──────────────────────────────────────────────────────┐
│ Supabase: Postgres + RLS · Auth · Realtime · Storage   │
│ Edge Functions (Deno):                                 │
│  • scan-products   (cron: ingest signals → TRUE score) │
│  • audit-url       (credit-metered deep dive)          │
│  • generate-hooks  (LLM ad angles)                     │
│  • import-product  (Shopify / TikTok Shop / AutoDS)    │
│  • revenuecat-webhook (entitlements → profiles)        │
└──────────────────────────────────────────────────────┘
```

- **State:** local cache (MMKV) for last scan results + offline viewing; Supabase as source of truth; Realtime channel pushes new "winners" to the feed.
- **Security:** RLS on every user table; service-role key only inside Edge Functions; partner OAuth tokens encrypted (Supabase Vault).
- **Cost control:** products are scanned **once globally** and shared across users; users pay only for personalized filters → AI cost scales with catalog, not with user count.

### 4.1 Monetization architecture (v1.2)

```
App (Expo) ── Purchases.logIn(supabase user id) ──► RevenueCat ──► App Store / Google Play
   │  useSubscription(): RC listener (instant) + Supabase Realtime (server truth)
   │                                              │ webhook (Authorization header)
   ▼                                              ▼
Supabase RPC consume_scan() / consume_credit()   Edge Function revenuecat-webhook
   │                                              │ apply_revenuecat_event(): idempotent on event.id
   ▼                                              ▼
profiles (credits, scans_used_week)  ◄──────  user_subscriptions (status, expires_at)
```

| Rule | Implementation |
|---|---|
| Pro access | `user_subscriptions.expires_at > now()` (`has_pro()`), entitlement `pro_access` |
| Free tier | `consume_scan()`: 3 scans per ISO week, then app shows `FeatureGateModal` → `PaywallScreen` |
| Credits | `credits_5_pack` → +5 credits on `NON_RENEWING_PURCHASE`; `consume_credit()` spends 1; never expire |
| Cancellation | status `cancelled`, access kept until period end; `EXPIRATION` → `expired` |
| Refund | `CANCELLATION` sets `expires_at` to refund time → access ends |
| Security | RLS: users read only their own rows; all writes via service role / security-definer functions |

### 4.2 Product Feed & TRUE Score UI (v1.3)

| Component | File | Spec |
|---|---|---|
| Feed screen | `mobile/src/screens/ProductFeedScreen.tsx` | Header tier badge (FREE · n left / PRO), filter button, tabs: All · Trending Now (sort by 7d growth) · Health & Beauty · Pets · Kids · Smart Gadgets; virtualized `FlatList`, infinite scroll, pull-to-refresh, "N new products" banner |
| Product card | `mobile/src/components/ProductCard.tsx` | Swipeable image gallery; **TRUE badge** green >85 / yellow 70–84 / red <70; **7d growth badge**; **margin bar** cost → retail → profit with x-multiple (yellow if <3x); 1-Click Import, Ad Spy & Angles, wishlist ★ |
| Filters | `mobile/src/components/FilterDrawer.tsx` | Sliders: min profit $, min TRUE score, min 7d growth %; toggles: USA stock / EU stock / China direct |
| Data hook | `mobile/src/hooks/useProductFeed.ts` | `get_feed()` RPC, 20/page, 60 s in-memory cache per filter set, optimistic wishlist, Realtime broadcast `feed:new_product` |
| Backend | `supabase/migrations/0005_product_feed.sql` | `scanned_products` (+images, fulfillment, true_score_total, generated profit), `product_unlocks`, `get_feed()`, `unlock_product()` |

**Tier rule (server-enforced):** free users get every row with score + growth teasers, but **title, costs, profit, supplier URL and extra images are nulled** until unlocked. Unlocking spends one of the **3 weekly free scans** (`unlock_product()` → `consume_scan()`); the app blurs locked cards. Pro users see everything; 1-Click Import and Ad Spy open the paywall for free users. Direct `scanned_products` reads are Pro-only (RLS), so the blur cannot be bypassed via the API.

---

## 5. Go-To-Market & Acquisition

1. **Organic short-form engine (TikTok + Instagram Reels + YouTube Shorts)**
   - Format: screen-record demos — *"How I found a $50k/mo product in 10 seconds."*
   - Cadence: 1–2 posts/day from launch-minus-30 days; reuse each app "winner" as content.
   - Always show real scan output; avoid income claims that can't be substantiated (FTC).
2. **Creator affiliate program**
   - E-commerce creators get custom invite codes (RevenueCat offer codes / promo links).
   - Offer: **30% of first-year subscription revenue [EST]**, paid monthly; tracked via `referral_codes` table.
3. **Waitlist → launch**
   - Waitlist on `ai-product-finder.brai.fi`; early users get 1 month Pro free.
4. **ASO:** keywords "dropshipping", "product research", "TikTok Shop winning products".

**Launch KPIs (first 90 days) [EST]:** 10k installs · 400 Pro subs · MRR ≈ $8k · D30 retention ≥ 20%.

---

## 6. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| TikTok Shop data access / ToS | License a data provider; keep source adapters swappable |
| Apple review (affiliate links, web checkout) | Follow guideline 3.1 rules; EU-only alt payment per Oct-2026 terms |
| Low affiliate payouts vs. brief | Negotiate custom partner tiers; treat Stream B as CAC subsidy, not core revenue |
| AI cost overruns | Global shared scans, model routing, per-tier rate limits |
| Saturation (everyone sees same winners) | Personalised niche filters, early-signal (7d) weighting |

---

## 7. Living Roadmap & Revision Log

### Roadmap

| Version | Milestone | Target |
|---|---|---|
| **v1.0** | Business plan + sync engine | 2026-12 ✅ |
| **v1.1** | Supabase DB schema + RLS + migrations | 2026-12 ✅ |
| **v1.2** | RevenueCat integration (entitlements, webhook, paywall) | 2026-12 ✅ |
| **v1.3** | Product Feed & TRUE Score UI (feed RPC, tier locking, filters) | 2026-12 ✅ |
| v1.4 | TRUE scoring pipeline (data provider + Claude scoring) → fills `scanned_products` | 2027-01 |
| v1.5 | 1-click import drawer: Shopify + TikTok Shop + AutoDS; Ad angles generation | 2027-02 |
| v1.6 | Auth screens, Expo beta (TestFlight / Play internal) + web portal | 2027-02 |
| v2.0 | Public launch + creator affiliate program | 2027-03 |

### Revision Log

| Version | Date | Change | Author |
|---|---|---|---|
| 1.3 | 2026-12-06 | Product Feed & TRUE Score UI: feed screen, product card, filter drawer, `useProductFeed`; `scanned_products` + server-side tier locking; roadmap shifted (scoring pipeline → v1.4) | Brai Oy / Claude |
| 1.2 | 2026-12-06 | RevenueCat monetization: entitlement `pro_access`, `pro_monthly` $19.99 / `pro_annual` $199.99 / `credits_5_pack` $9.99; `user_subscriptions` table + webhook; Expo app shell with `useSubscription`, `PaywallScreen`, `FeatureGateModal`; unit economics recalculated | Brai Oy / Claude |
| 1.1 | 2026-12-06 | Supabase project `roeqjtorlmlyaursqojh` (eu-north-1) created; core schema (11 tables, RLS, free-scan gate) applied; credit packs never expire | Brai Oy / Claude |
| 1.0 | 2026-12-06 | Initial plan; affiliate & fee figures verified against vendor pages; Expo chosen; sync engine added | Brai Oy / Claude |

---

### Sources (checked 2026-12-06)
- Shopify affiliate earnings: https://help.shopify.com/en/affiliates/earnings
- AutoDS affiliate program: https://intercom.help/autods---new/en/articles/12700285-autods-affiliate-and-referrals-programs-what-they-are-and-how-to-join
- Zendrop affiliate: https://www.zendrop.com/become-a-zendrop-affiliate/
- USAdrop affiliate: https://usadrop.com/affiliate-program/
- RevenueCat pricing: https://www.revenuecat.com/pricing
- App store fees (RevenueCat summary): https://www.revenuecat.com/blog/engineering/app-store-fees
