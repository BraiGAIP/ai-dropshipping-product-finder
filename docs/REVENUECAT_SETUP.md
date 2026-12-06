# v1.2 — RevenueCat Monetization Spec

## 1. Configuration & offerings
| Item | Value |
|---|---|
| Entitlement | `pro_access`: unlimited TRUE scans, 1-click import, AI video hook generator |
| `pro_monthly` | Auto-renewing, **$19.99/mo** → `pro_access` |
| `pro_annual` | Auto-renewing, **$199.99/yr** → `pro_access` |
| `credits_5_pack` | Consumable, **$9.99** → +5 deep-audit credits (never expire) |
| Offering `default` (current) | packages `$rc_monthly` → `pro_monthly`, `$rc_annual` → `pro_annual` |
| Offering `credits` | one package → `credits_5_pack` |
| Free tier | 3 TRUE scans per ISO week (server-enforced `consume_scan()`), then `FeatureGateModal` |

Product ids must be identical in App Store Connect, Google Play Console and RevenueCat.

## 2. Backend (deployed to Supabase `roeqjtorlmlyaursqojh`)
| Part | File |
|---|---|
| Webhook | `supabase/functions/revenuecat-webhook/index.ts` → `https://roeqjtorlmlyaursqojh.supabase.co/functions/v1/revenuecat-webhook` |
| Event logic | `apply_revenuecat_event()` in `supabase/migrations/0004_user_subscriptions.sql` |
| Tables | `user_subscriptions` (status, product, store, expires_at), `profiles` (credits, scan counter), `revenuecat_events` (idempotency log) |
| RLS | users can SELECT only their own rows; no client writes; Realtime enabled on both tables |
| Self-test | `supabase/tests/revenuecat_selftest.sql` |

| Event | Effect |
|---|---|
| `INITIAL_PURCHASE`, `RENEWAL`, `UNCANCELLATION`, `SUBSCRIPTION_EXTENDED`, `TEMPORARY_ENTITLEMENT_GRANT`, `REFUND_REVERSED` | status `active`, `expires_at` = later of old/new |
| `CANCELLATION` | status `cancelled`, `expires_at` = event value (period end, or refund time) |
| `EXPIRATION` | status `expired` |
| `BILLING_ISSUE` | status `billing_issue`, access unchanged (grace period) |
| `NON_RENEWING_PURCHASE` `credits_5_pack` | `profiles.credits += 5` |
| duplicates / unknown user / other | logged, no change |

## 3. App (Expo, `mobile/`)
| File | Role |
|---|---|
| `src/lib/revenuecat.ts` | `initPurchases(userId)`: configure + `logIn(supabase user id)` |
| `src/hooks/useSubscription.ts` | `{ isPro, status, expiresAt, credits, scansLeft }`; RC listener + Supabase Realtime |
| `src/screens/PaywallScreen.tsx` | Dark-mode paywall: plans, savings badge, credit pack, restore |
| `src/components/FeatureGateModal.tsx` | Bottom-sheet gate shown when `consume_scan()` returns false |
| `App.tsx` | Shell wiring gate → paywall → unlock |

Run: `cd mobile && cp .env.example .env` (fill keys) → `npx expo run:ios` / `run:android` (dev build; real purchases need a dev build, not Expo Go).

## 4. Dashboard steps (Hans)
1. RevenueCat project → add iOS app (App Store Connect API key + In-App Purchase key) and Android app (Play service-account JSON).
2. Create entitlement, products and offerings per §1.
3. Webhook: Integrations → Webhooks → URL above; *Authorization header value* = long random string. Same string → Supabase → Edge Functions → Secrets → `REVENUECAT_WEBHOOK_AUTH`. Test event should return `{"result":"no_user"}`.
4. Copy RevenueCat **public** SDK keys + Supabase anon key into `mobile/.env`.
5. Enroll Brai Oy in Apple Small Business Program (15% fee).

## Not handled yet
- `TRANSFER` events, consumable refunds, HMAC signature check (optional hardening).
