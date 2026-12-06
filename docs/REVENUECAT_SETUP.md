# v1.2 — RevenueCat Setup Spec

## Backend (done)
| Item | Value |
|---|---|
| Webhook URL | `https://roeqjtorlmlyaursqojh.supabase.co/functions/v1/revenuecat-webhook` |
| Auth | `Authorization` header must equal Supabase secret `REVENUECAT_WEBHOOK_AUTH` (fails closed with 401 until set) |
| Logic | `public.apply_revenuecat_event(jsonb)`: idempotent on `event.id`; Pro access = `profiles.pro_expires_at > now()`; credit packs add to `profiles.credits` (never expire) |
| Spend | `consume_scan()` (3/week free, unlimited Pro), `consume_credit()` (1 audit) |
| Self-check | `supabase/tests/revenuecat_selftest.sql` |

## Dashboard setup (Hans)
1. **RevenueCat project** "AI Dropshipping Product Finder" → add iOS app (App Store Connect API key + In-App Purchase key) and Android app (Play service-account JSON).
2. **Entitlement:** identifier `pro`.
3. **Products** (same ids in App Store Connect + Play Console):

| Product id | Type | Price | Attach to |
|---|---|---|---|
| `pro_monthly` | Auto-renewing sub | $24.99 | `pro` |
| `pro_annual` | Auto-renewing sub | $179.99 | `pro` |
| `audit_credits_5` | Consumable | $9.99 | — |
| `audit_credits_20` | Consumable | $29.99 | — |

4. **Offering** `default`: packages `$rc_monthly` → `pro_monthly`, `$rc_annual` → `pro_annual`; offering `credits` with the two consumables.
5. **Webhook:** Integrations → Webhooks → URL above; *Authorization header value* = a long random string. Put the same string in Supabase → Edge Functions → Secrets → `REVENUECAT_WEBHOOK_AUTH`. Send a test event: response should be `{"result":"no_user"}`.
6. **Apple Small Business Program:** enroll Brai Oy (15% fee).

## App integration (v1.5, Expo)
```ts
import Purchases from "react-native-purchases";
Purchases.configure({ apiKey: Platform.OS === "ios" ? RC_IOS_KEY : RC_ANDROID_KEY });
await Purchases.logIn(session.user.id);          // REQUIRED: app_user_id = Supabase user id
const offerings = await Purchases.getOfferings(); // paywall: RevenueCatUI.presentPaywallIfNeeded({ requiredEntitlementIdentifier: "pro" })
```
- Paywall UI: `react-native-purchases-ui` (remote-configurable paywall, no app release needed for price tests).
- Client may read `customerInfo.entitlements.active.pro` for instant UI; server truth is `profiles.pro_expires_at`.

## Not handled yet
- `TRANSFER` events and consumable refunds → add with restore/refund flows.
- HMAC signature verification → optional hardening.
