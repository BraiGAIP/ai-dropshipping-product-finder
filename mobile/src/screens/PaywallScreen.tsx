import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Purchases, { PURCHASES_ERROR_CODE, PurchasesError, PurchasesPackage } from "react-native-purchases";
import { CREDITS_OFFERING, ENTITLEMENT } from "../lib/revenuecat";
import { colors } from "../theme";

const FEATURES = [
  "Unlimited TRUE product scans",
  "1-click import to Shopify & TikTok Shop",
  "AI video hook & ad angle generator",
  "Ad Spy on trending products",
];

type Props = { onClose: () => void; onUnlocked?: () => void };

export default function PaywallScreen({ onClose, onUnlocked }: Props) {
  const [subs, setSubs] = useState<PurchasesPackage[]>([]);
  const [credits, setCredits] = useState<PurchasesPackage | null>(null);
  const [selected, setSelected] = useState<PurchasesPackage | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Purchases.getOfferings()
      .then((o) => {
        const pkgs = o.current?.availablePackages ?? [];
        setSubs(pkgs);
        setSelected(o.current?.annual ?? pkgs[0] ?? null);
        setCredits(o.all[CREDITS_OFFERING]?.availablePackages[0] ?? null);
      })
      .catch((e) => Alert.alert("Could not load plans", String(e?.message ?? e)));
  }, []);

  async function buy(pkg: PurchasesPackage) {
    setBusy(true);
    try {
      const { customerInfo } = await Purchases.purchasePackage(pkg);
      if (customerInfo.entitlements.active[ENTITLEMENT] || pkg.product.identifier === "credits_5_pack") {
        onUnlocked?.();
        onClose();
      }
    } catch (e) {
      const err = e as PurchasesError;
      if (err.code !== PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) Alert.alert("Purchase failed", err.message);
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    setBusy(true);
    try {
      const info = await Purchases.restorePurchases();
      if (info.entitlements.active[ENTITLEMENT]) {
        onUnlocked?.();
        onClose();
      } else Alert.alert("Nothing to restore", "No active Pro subscription found for this account.");
    } catch (e) {
      Alert.alert("Restore failed", String((e as Error).message));
    } finally {
      setBusy(false);
    }
  }

  const monthly = subs.find((p) => p.packageType === "MONTHLY");

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>
      <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
        <Text style={s.close}>✕</Text>
      </Pressable>
      <Text style={s.title}>Find winners before they trend</Text>
      <Text style={s.subtitle}>AI Dropshipping Product Finder Pro</Text>

      <View style={s.features}>
        {FEATURES.map((f) => (
          <Text key={f} style={s.feature}>✓  {f}</Text>
        ))}
      </View>

      {subs.length === 0 && <ActivityIndicator color={colors.accent} style={{ marginVertical: 24 }} />}
      {subs.map((p) => {
        const active = selected?.identifier === p.identifier;
        const isAnnual = p.packageType === "ANNUAL";
        const save = isAnnual && monthly ? Math.round((1 - p.product.price / (monthly.product.price * 12)) * 100) : 0;
        return (
          <Pressable
            key={p.identifier}
            onPress={() => setSelected(p)}
            style={[s.plan, active && s.planActive]}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.planName}>{isAnnual ? "Annual" : "Monthly"}</Text>
              <Text style={s.planPrice}>
                {p.product.priceString} / {isAnnual ? "year" : "month"}
              </Text>
            </View>
            {save > 0 && <Text style={s.badge}>Save {save}%</Text>}
          </Pressable>
        );
      })}

      <Pressable
        disabled={!selected || busy}
        onPress={() => selected && buy(selected)}
        style={[s.cta, (!selected || busy) && { opacity: 0.5 }]}
        accessibilityRole="button"
      >
        {busy ? <ActivityIndicator color={colors.accentText} /> : <Text style={s.ctaText}>Unlock Pro</Text>}
      </Pressable>

      {credits && (
        <Pressable disabled={busy} onPress={() => buy(credits)} style={s.secondary} accessibilityRole="button">
          <Text style={s.secondaryText}>Just one product? 5 deep-audit credits · {credits.product.priceString}</Text>
        </Pressable>
      )}

      <Pressable onPress={restore} disabled={busy} accessibilityRole="button">
        <Text style={s.link}>Restore purchases</Text>
      </Pressable>
      <Text style={s.legal}>
        Subscriptions renew automatically until cancelled in your store account settings. Credits never expire.
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 24, paddingTop: 56 },
  close: { color: colors.muted, fontSize: 20, alignSelf: "flex-end" },
  title: { color: colors.text, fontSize: 28, fontWeight: "800", marginTop: 8 },
  subtitle: { color: colors.accent, fontSize: 15, fontWeight: "600", marginTop: 6 },
  features: { marginVertical: 24, gap: 10 },
  feature: { color: colors.text, fontSize: 16 },
  plan: {
    flexDirection: "row", alignItems: "center", padding: 16, borderRadius: 14,
    backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, marginBottom: 12,
  },
  planActive: { borderColor: colors.accent, backgroundColor: colors.cardActive },
  planName: { color: colors.text, fontSize: 17, fontWeight: "700" },
  planPrice: { color: colors.muted, fontSize: 14, marginTop: 2 },
  badge: { color: colors.bg, backgroundColor: colors.success, fontWeight: "700", fontSize: 12, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: "hidden" },
  cta: { backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 16, alignItems: "center", marginTop: 8 },
  ctaText: { color: colors.accentText, fontSize: 17, fontWeight: "800" },
  secondary: { borderRadius: 14, paddingVertical: 14, alignItems: "center", marginTop: 12, borderWidth: 1, borderColor: colors.border },
  secondaryText: { color: colors.text, fontSize: 14 },
  link: { color: colors.muted, textAlign: "center", marginTop: 20, textDecorationLine: "underline" },
  legal: { color: colors.muted, fontSize: 11, textAlign: "center", marginTop: 16, lineHeight: 16 },
});
