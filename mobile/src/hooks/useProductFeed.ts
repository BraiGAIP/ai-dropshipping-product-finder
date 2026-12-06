import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

export type Niche = "health_beauty" | "pets" | "kids" | "smart_gadgets";
export type Fulfillment = "usa" | "eu" | "china";

export type FeedFilters = {
  niche: Niche | null;          // null = All
  sort: "score" | "growth";     // "growth" = Trending Now tab
  minProfit: number;
  minScore: number;
  minGrowth7d: number | null;
  fulfillment: Fulfillment[];   // empty = any
};

export const DEFAULT_FILTERS: FeedFilters = {
  niche: null, sort: "score", minProfit: 0, minScore: 0, minGrowth7d: null, fulfillment: [],
};

export type FeedProduct = {
  id: string;
  locked: boolean;
  saved: boolean;
  title: string;
  niche: Niche | null;
  images: string[];
  true_score_total: number | null;
  growth_7d: number | null;
  growth_30d: number | null;
  landed_cost: number | null;
  suggested_price: number | null;
  profit: number | null;
  fulfillment: Fulfillment | null;
  source_url: string | null;
};

const PAGE = 20;
const TTL_MS = 60_000;
type Entry = { items: FeedProduct[]; done: boolean; at: number };
const cache = new Map<string, Entry>(); // in-memory, per app session

const key = (f: FeedFilters) => JSON.stringify(f);

async function fetchPage(f: FeedFilters, offset: number): Promise<FeedProduct[]> {
  const { data, error } = await supabase.rpc("get_feed", {
    p_niche: f.niche,
    p_min_profit: f.minProfit,
    p_min_score: f.minScore,
    p_min_growth_7d: f.minGrowth7d,
    p_fulfillment: f.fulfillment.length ? f.fulfillment : null,
    p_sort: f.sort,
    p_limit: PAGE,
    p_offset: offset,
  });
  if (error) throw error;
  return (data ?? []) as FeedProduct[];
}

/**
 * Product feed: paginated get_feed() RPC, 60 s in-memory cache per filter set,
 * Realtime broadcast for "N new products". Tier rules are enforced server-side:
 * locked rows come back without title/costs/source; unlock() spends a weekly free scan.
 */
export function useProductFeed(filters: FeedFilters, isPro: boolean) {
  const k = key(filters);
  const [items, setItems] = useState<FeedProduct[]>(() => cache.get(k)?.items ?? []);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newCount, setNewCount] = useState(0);
  const inflight = useRef(false);

  const write = (entry: Entry) => {
    cache.set(k, entry);
    setItems(entry.items);
  };

  const load = useCallback(
    async (reset: boolean) => {
      if (inflight.current) return;
      const cached = cache.get(k);
      if (!reset && cached?.done) return;
      inflight.current = true;
      reset ? setRefreshing(true) : setLoading(true);
      setError(null);
      try {
        const base = reset ? [] : cached?.items ?? [];
        const page = await fetchPage(filters, base.length);
        const seen = new Set(base.map((p) => p.id)); // offset paging can repeat rows after inserts
        write({ items: [...base, ...page.filter((p) => !seen.has(p.id))], done: page.length < PAGE, at: Date.now() });
        if (reset) setNewCount(0);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        inflight.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [k],
  );

  // filter change: serve cache if fresh, else fetch
  useEffect(() => {
    const cached = cache.get(k);
    if (cached && Date.now() - cached.at < TTL_MS) setItems(cached.items);
    else load(true);
  }, [k, load]);

  // tier change (e.g. just bought Pro): everything unlocks, so refetch
  useEffect(() => {
    cache.clear();
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro]);

  useEffect(() => {
    const ch = supabase
      .channel("feed")
      .on("broadcast", { event: "new_product" }, ({ payload }) => {
        if (!filters.niche || payload?.niche === filters.niche) setNewCount((n) => n + 1);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [filters.niche]);

  const patch = (id: string, change: Partial<FeedProduct>) => {
    for (const [ck, entry] of cache) {
      cache.set(ck, { ...entry, items: entry.items.map((p) => (p.id === id ? { ...p, ...change } : p)) });
    }
    setItems((cur) => cur.map((p) => (p.id === id ? { ...p, ...change } : p)));
  };

  /** Returns false when the free weekly limit is reached (show paywall). */
  const unlock = async (id: string): Promise<boolean> => {
    const { data, error } = await supabase.rpc("unlock_product", { pid: id });
    if (error) throw error;
    if (!data) return false;
    cache.clear(); // unlocked row now has full data
    await load(true);
    return true;
  };

  const toggleSave = async (p: FeedProduct) => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    patch(p.id, { saved: !p.saved }); // optimistic
    const q = p.saved
      ? supabase.from("user_saved_products").delete().eq("user_id", auth.user.id).eq("product_id", p.id)
      : supabase.from("user_saved_products").insert({ user_id: auth.user.id, product_id: p.id });
    const { error } = await q;
    if (error) patch(p.id, { saved: p.saved }); // roll back
  };

  return {
    items,
    loading,
    refreshing,
    error,
    newCount,
    refresh: () => load(true),
    loadMore: () => load(false),
    unlock,
    toggleSave,
  };
}
