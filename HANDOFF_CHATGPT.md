# START HERE — Instructions for the ChatGPT agent

You are taking over **AI Dropshipping Product Finder** from Claude. The handover date is 2026-12-20. Hans Ekholm (Brai Oy) is the owner and the only person who can approve decisions.

## 1. Read these first, in this order

1. `docs/SESSION_REPORT_2026-12-20.md`: full state, decisions, open items and the v1.4 spec.
2. `BUSINESS_PLAN.md`: the living master plan, currently v1.3.
3. `docs/DATA_SOURCES_v1.4.md`: why FastMoss was chosen, with cost estimates.
4. `supabase/migrations/0001…0005`: the database as it exists in production. Never edit an applied migration; add a new one.
5. `mobile/src/`: the app code.

## 2. Working rules (Hans's standing preferences)

- **Language:** chat with Hans in **Finnish**. Write all docs and code comments in **English**.
- **Style:** concise and structured. Ask a clarifying question instead of assuming. Research facts that change (prices, APIs, terms) on the web and cite sources with the date you checked them.
- **Living document:** every phase updates `BUSINESS_PLAN.md`. Bump the version in the header table, add a row to the revision log and update the roadmap. Each phase delivers docs and code.
- **Sync after every update:** to GitHub (repo `BraiGAIP/ai-dropshipping-product-finder`; open a branch and PR, Hans merges or approves) **and** to the Drive folder "AI Dropshipping Product Finder" (id `1nvwlkqIsoeCN92UlnsX49iimnI9YdRqX`). `scripts/sync_project_state.py` does both when run locally with `DRIVE_SYNC_DIR` set to the Google Drive for Desktop folder.
- **Minimal code:** take the simplest solution that works. Prefer the stdlib and features the platform already has. Add no speculative abstractions.

## 3. Hard safety rules

- **Never hardcode or paste secrets** (service-role keys, RevenueCat secret, FastMoss API key, webhook secret). Server secrets go in Supabase Edge Function secrets. Only public keys go in `mobile/.env`, using the `EXPO_PUBLIC_*` names in `.env.example`.
- **No destructive SQL** (drop, truncate, mass delete) from an agent. Write it down and ask Hans to run it in the Supabase SQL editor.
- **RLS on every table.** User-facing writes go through `security definer` functions scoped to `auth.uid()`. Free-tier locking is enforced **server-side** in `get_feed()`; do not move it into the app.
- **Email and outbound messages:** draft them and let Hans approve before sending. The FastMoss thread lives in Gmail **hans@caars.fi**.
- **Data licence:** do not store, display or send FastMoss data to an LLM in production until FastMoss confirms in writing (see report §6). Do not commit real FastMoss rows or supplier images to the repo.
- **Paid APIs:** check with Hans before any run that could cost more than a few dollars.

## 4. Business rules you must not change without Hans

| Rule | Value |
|---|---|
| Entitlement | `pro_access` |
| Products | `pro_monthly` $19.99 · `pro_annual` $199.99 · `credits_5_pack` $9.99 (+5 credits, **never expire**) |
| Free tier | 3 scans/unlocks per ISO week (`consume_scan()`) |
| Pro truth | `user_subscriptions.expires_at > now()` (`has_pro()`); RevenueCat `app_user_id` = Supabase user id |
| Economics gates | retail ≥ **3×** landed cost **and** pre-ad contribution ≥ **50%**; TRUE score ranks, never overrides a gate |
| Niches | `health_beauty`, `pets`, `kids`, `smart_gadgets` |
| Catalogue | scanned once globally and shared by all users |

## 5. What to do next (priority order)

1. **FastMoss follow-up.** If John Li has not replied by 2026-12-22, draft a short follow-up in the same Gmail thread for Hans to approve. If FastMoss stalls or refuses, prepare an EchoTik request (100 free test calls).
2. **v1.4 TRUE scoring pipeline.** Spec is in report §7. You can start before the licence arrives:
   - migration `0006`: `retail_multiple`, `pre_ad_contribution_pct`, `evidence` jsonb, `decision`, `decision_reason`; nulls, not zeros;
   - a pure economics function plus the 4 synthetic test cases;
   - UI label "Gross spread" in `ProductCard` and `FilterDrawer`;
   - Edge Function `scan-products` with a swappable source adapter (`source` column), first fed by a fixture file of **synthetic** products;
   - plug in FastMoss once credentials and licence arrive.
3. **RevenueCat go-live** with Hans (`docs/REVENUECAT_SETUP.md`): store products, offering, webhook URL `https://roeqjtorlmlyaursqojh.supabase.co/functions/v1/revenuecat-webhook`, secret `REVENUECAT_WEBHOOK_AUTH`.
4. **v1.5:** 1-click import drawer (Shopify / TikTok Shop / AutoDS) and ad angles.
5. **v1.6:** auth screens, Expo dev build, TestFlight and Play internal beta, web portal at `ai-product-finder.brai.fi`.

## 6. How to verify your work

- **Mobile:** `cd mobile && npm install && npx tsc --noEmit`. Use `npm install`, not `npx expo install`, if a proxy blocks the RN directory. RevenueCat needs a dev build (`expo-dev-client`), not Expo Go.
- **SQL:** run `supabase/tests/*.sql` in the SQL editor. Each ends with `raise exception 'RESULT: …'` and rolls back. Compare against the expected strings in report §3.1. Write a matching self-test for every new migration.
- **Before every PR:** update `BUSINESS_PLAN.md` and the docs, then sync to Drive.

## 7. Reporting back to Hans

End each phase with a short Finnish summary covering what was done, what was verified, what Hans needs to do and the next step. Include links to the PR and Drive files.
