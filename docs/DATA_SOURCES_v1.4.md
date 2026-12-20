# v1.4 — TikTok Shop Market Data: Source Selection

**Checked:** 2026-12-06. Prices marked **[EST]** are my estimates; vendors don't publish full price lists.

## Key fact
The official **TikTok Shop Partner API is free but only covers your own shop** (products, orders, inventory). It does **not** expose other sellers' sales, so it cannot power trend discovery. A third-party data provider is required.

## Options

| Provider | Access | Price (public info) | 7d/30d trends | Licence risk | Verdict |
|---|---|---|---|---|---|
| **FastMoss** | Official REST API (52+ endpoints: products, shops, creators, videos) + **remote MCP for Claude** | "From **$0.01/call**", 1 call = up to 10 rows, **empty results free**; trial quota on request | **Yes**: product sales-trend endpoint, 1,500+ days history, 20+ regions | Redistribution/AI terms **not published** → must confirm in writing | **Recommended** |
| **EchoTik** | REST API, docs at opendoc.echotik.live | 100 free test requests; prices on request (dashboard "Essential" $2,400/yr) | Yes (price trends, rankings, category trends) | Commercial terms not published | **Fallback** |
| **Kalodata** | API via Open Center, credit-billed | Not published | Yes, 15 markets | **ToS §14.6 bans use in AI/ML systems without written consent** → blocks our Claude scoring | Avoid unless they grant consent |
| **Apify scrapers** (e.g. apivault_labs) | Pay-per-result scraping | **$3 / 1,000 rows** + platform usage | **No**: only cumulative sold count; we'd build trends from our own daily snapshots | **High**: unofficial scraping of TikTok; can break any day | Prototype only, not production |

## Cost estimate [EST]
Assumption: daily scan of 4 niches × ~1,250 candidates = 5,000 products/day, plus sales-trend calls for the top ~300.

| Provider | Calc | ≈ / month |
|---|---|---|
| FastMoss | 500 list calls + 300 trend calls = 800 calls/day × $0.01 × 30 | **≈ $240** (at the "from" price) |
| Apify | 5,000 rows × $0.003 × 30 + platform | ≈ $450+ |

The feed is shared across all users (scanned once globally), so data cost is flat, not per user. Break-even is ≈ 18 Pro subscribers at $13.49 contribution.

## Recommendation
1. **FastMoss as primary source.** Apply for the API trial and get written confirmation that we may (a) store data, (b) show derived metrics to our app users, (c) process it with an LLM.
2. **Prototype today via FastMoss MCP in Claude**: validate TRUE scoring on real data before writing the ingestion function.
3. Keep the source adapter swappable (`source` column already exists in `scanned_products`), so EchoTik can be added if FastMoss terms or prices fail.

## What Hans needs to do
- Create a FastMoss account under Brai Oy and request the API trial.
- Send them the licence question (draft available on request).

## Sources
- FastMoss Developer Center: https://developers.fastmoss.com/home · API overview: https://developers.fastmoss.com/api/overview · Pricing: https://developers.fastmoss.com/api/pricing
- EchoTik API: https://echotik.live/en/api-service · pricing blog: https://www.echotik.live/blog/is-tiktok-shop-api-free-and-pricing-plans-explained/
- Kalodata API + ToS note: https://www.socialcrawl.dev/blog/kalodata-api-alternative
- Apify TikTok Shop scraper: https://apify.com/apivault_labs/tiktok-shop-scraper
