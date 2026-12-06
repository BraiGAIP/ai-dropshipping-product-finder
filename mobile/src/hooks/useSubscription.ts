import { useCallback, useEffect, useState } from "react";
import Purchases, { CustomerInfo } from "react-native-purchases";
import { supabase } from "../lib/supabase";
import { ENTITLEMENT } from "../lib/revenuecat";

export const FREE_SCANS_PER_WEEK = 3;

export type SubscriptionState = {
  loading: boolean;
  isPro: boolean;
  status: "active" | "cancelled" | "billing_issue" | "expired" | "none";
  expiresAt: Date | null;
  credits: number;
  scansLeft: number; // Infinity for Pro
  refresh: () => Promise<void>;
};

const weekStart = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); // ISO Monday, matches date_trunc('week')
  return d.toISOString().slice(0, 10);
};

/**
 * Real-time subscription state.
 * - RevenueCat customerInfo listener: instant unlock right after purchase.
 * - Supabase Realtime on user_subscriptions + profiles: server truth (what the backend enforces), credits, scan count.
 */
export function useSubscription(userId: string | null): SubscriptionState {
  const [loading, setLoading] = useState(true);
  const [rcPro, setRcPro] = useState(false);
  const [sub, setSub] = useState<{ status: SubscriptionState["status"]; expires_at: string | null } | null>(null);
  const [profile, setProfile] = useState<{ credits: number; scans_used_week: number; scan_week_start: string } | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    const [s, p] = await Promise.all([
      supabase.from("user_subscriptions").select("status, expires_at").eq("user_id", userId).maybeSingle(),
      supabase.from("profiles").select("credits, scans_used_week, scan_week_start").eq("id", userId).maybeSingle(),
    ]);
    setSub(s.data as typeof sub);
    setProfile(p.data);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    load();
    const onInfo = (info: CustomerInfo) => setRcPro(!!info.entitlements.active[ENTITLEMENT]);
    Purchases.getCustomerInfo().then(onInfo).catch(() => {});
    Purchases.addCustomerInfoUpdateListener(onInfo);

    const channel = supabase
      .channel(`sub:${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_subscriptions", filter: `user_id=eq.${userId}` }, load)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${userId}` }, load)
      .subscribe();

    return () => {
      Purchases.removeCustomerInfoUpdateListener(onInfo);
      supabase.removeChannel(channel);
    };
  }, [userId, load]);

  const expiresAt = sub?.expires_at ? new Date(sub.expires_at) : null;
  const serverPro = !!expiresAt && expiresAt > new Date();
  const isPro = serverPro || rcPro; // RC may be ahead of the webhook by a few seconds
  const used = profile && profile.scan_week_start >= weekStart() ? profile.scans_used_week : 0;

  return {
    loading,
    isPro,
    status: sub?.status ?? "none",
    expiresAt,
    credits: profile?.credits ?? 0,
    scansLeft: isPro ? Infinity : Math.max(0, FREE_SCANS_PER_WEEK - used),
    refresh: load,
  };
}
