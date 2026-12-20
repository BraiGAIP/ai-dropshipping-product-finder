# AI Dropshipping Product Finder (Brai Oy)

Mobile app (Expo) plus Supabase backend that finds trending TikTok Shop products and scores them with the TRUE method (Trending, Relevant, Unique, Economics ≥ 3×).

- **New agent or developer?** Start with [`HANDOFF_CHATGPT.md`](HANDOFF_CHATGPT.md), then [`docs/SESSION_REPORT_2026-12-20.md`](docs/SESSION_REPORT_2026-12-20.md).
- Business plan (living doc): [`BUSINESS_PLAN.md`](BUSINESS_PLAN.md)
- Status: v1.3 shipped (DB, RevenueCat, product feed UI). Next is v1.4, the TRUE scoring pipeline; it is waiting on the FastMoss data licence.

| Path | Contents |
|---|---|
| `mobile/` | Expo SDK 58 app (paywall, feed, filters) |
| `supabase/migrations/` | Applied schema 0001–0005 |
| `supabase/functions/` | Edge Functions (`revenuecat-webhook`) |
| `supabase/tests/` | Roll-back self-tests |
| `docs/` | Setup guides, data-source research, session reports |
| `scripts/sync_project_state.py` | Sync to Google Drive and GitHub |
