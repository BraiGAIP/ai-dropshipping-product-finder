import { memo } from "react";
import { FlatList, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { BlurView } from "expo-blur";
import type { FeedProduct } from "../hooks/useProductFeed";
import { colors } from "../theme";

const scoreColor = (s: number) => (s > 85 ? colors.success : s >= 70 ? colors.warning : colors.danger);
const money = (n: number | null) => (n == null ? "—" : `$${n.toFixed(2)}`);
const pct = (n: number | null) => (n == null ? "—" : `${n >= 0 ? "+" : ""}${Math.round(n)}%`);

export function TrueScoreBadge({ score }: { score: number | null }) {
  if (score == null) return null;
  const c = scoreColor(score);
  return (
    <View style={[s.badge, { borderColor: c }]} accessibilityLabel={`TRUE score ${score} out of 100`}>
      <Text style={[s.badgeScore, { color: c }]}>{score}</Text>
      <Text style={s.badgeLabel}>/100 TRUE</Text>
    </View>
  );
}

function MarginBar({ cost, retail, profit }: { cost: number | null; retail: number | null; profit: number | null }) {
  const ratio = cost && retail ? Math.min(1, cost / retail) : 0;
  const multiple = cost && retail ? retail / cost : null;
  return (
    <View style={{ marginTop: 12 }}>
      <View style={s.barTrack}>
        <View style={[s.barCost, { flex: ratio || 0.001 }]} />
        <View style={[s.barProfit, { flex: 1 - ratio || 0.001 }]} />
      </View>
      <View style={s.barLabels}>
        <Text style={s.muted}>Cost {money(cost)}</Text>
        <Text style={s.muted}>→ Retail {money(retail)}</Text>
        <Text style={[s.profit, multiple != null && multiple < 3 && { color: colors.warning }]}>
          Profit {money(profit)}{multiple ? ` · ${multiple.toFixed(1)}x` : ""}
        </Text>
      </View>
    </View>
  );
}

type Props = {
  product: FeedProduct;
  onImport: (p: FeedProduct) => void;
  onAdSpy: (p: FeedProduct) => void;
  onToggleSave: (p: FeedProduct) => void;
  onUnlock: (p: FeedProduct) => void;
};

function ProductCard({ product: p, onImport, onAdSpy, onToggleSave, onUnlock }: Props) {
  const { width } = useWindowDimensions();
  const imgW = width - 32;

  return (
    <View style={s.card}>
      <View>
        <FlatList
          data={p.images.length ? p.images : [null]}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(u, i) => `${u}-${i}`}
          renderItem={({ item }) =>
            item ? (
              <Image source={{ uri: item }} style={{ width: imgW, height: imgW * 0.75 }} resizeMode="cover" />
            ) : (
              <View style={[s.noImg, { width: imgW, height: imgW * 0.75 }]} />
            )
          }
        />
        <View style={s.topRow} pointerEvents="none">
          <TrueScoreBadge score={p.true_score_total} />
          <Text style={[s.growth, (p.growth_7d ?? 0) < 0 && { color: colors.danger }]}>{pct(p.growth_7d)} 7d</Text>
        </View>
        {p.locked && (
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill}>
            <View style={s.lockWrap}>
              <Text style={s.lockTitle}>🔒 Locked winner</Text>
              <Text style={s.muted}>
                TRUE {p.true_score_total ?? "—"} · {pct(p.growth_7d)} 7d · {pct(p.growth_30d)} 30d
              </Text>
              <Pressable style={s.unlockBtn} onPress={() => onUnlock(p)} accessibilityRole="button">
                <Text style={s.btnPrimaryText}>Unlock (uses 1 free scan)</Text>
              </Pressable>
            </View>
          </BlurView>
        )}
      </View>

      {!p.locked && (
        <View style={s.body}>
          <View style={s.titleRow}>
            <Text style={s.title} numberOfLines={2}>{p.title}</Text>
            <Pressable onPress={() => onToggleSave(p)} hitSlop={10} accessibilityRole="button"
              accessibilityLabel={p.saved ? "Remove from wishlist" : "Save to wishlist"}>
              <Text style={[s.save, p.saved && { color: colors.accent }]}>{p.saved ? "★" : "☆"}</Text>
            </Pressable>
          </View>
          <Text style={s.muted}>
            {pct(p.growth_30d)} 30d · {p.fulfillment ? { usa: "USA stock", eu: "EU stock", china: "China direct" }[p.fulfillment] : "—"}
          </Text>
          <MarginBar cost={p.landed_cost} retail={p.suggested_price} profit={p.profit} />
          <View style={s.actions}>
            <Pressable style={[s.btn, s.btnPrimary]} onPress={() => onImport(p)} accessibilityRole="button">
              <Text style={s.btnPrimaryText}>1-Click Import</Text>
            </Pressable>
            <Pressable style={s.btn} onPress={() => onAdSpy(p)} accessibilityRole="button">
              <Text style={s.btnText}>Ad Spy & Angles</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

export default memo(ProductCard);

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, overflow: "hidden", marginHorizontal: 16, marginBottom: 16, borderWidth: 1, borderColor: colors.border },
  noImg: { backgroundColor: colors.cardActive },
  topRow: { position: "absolute", top: 12, left: 12, right: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  badge: { flexDirection: "row", alignItems: "baseline", backgroundColor: "rgba(11,13,18,0.85)", borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  badgeScore: { fontSize: 20, fontWeight: "900" },
  badgeLabel: { color: colors.muted, fontSize: 11, marginLeft: 3, fontWeight: "700" },
  growth: { color: colors.success, backgroundColor: "rgba(11,13,18,0.85)", fontWeight: "800", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, overflow: "hidden" },
  lockWrap: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  lockTitle: { color: colors.text, fontSize: 20, fontWeight: "800", marginBottom: 6 },
  unlockBtn: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 20, marginTop: 16 },
  body: { padding: 16 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: "700", flex: 1, marginBottom: 4 },
  save: { color: colors.muted, fontSize: 24 },
  muted: { color: colors.muted, fontSize: 13 },
  barTrack: { flexDirection: "row", height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: colors.border },
  barCost: { backgroundColor: colors.muted },
  barProfit: { backgroundColor: colors.success },
  barLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 6, flexWrap: "wrap", gap: 4 },
  profit: { color: colors.success, fontSize: 13, fontWeight: "800" },
  actions: { flexDirection: "row", gap: 10, marginTop: 16 },
  btn: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: "center", borderWidth: 1, borderColor: colors.border },
  btnPrimary: { backgroundColor: colors.accent, borderColor: colors.accent },
  btnText: { color: colors.text, fontWeight: "700" },
  btnPrimaryText: { color: colors.accentText, fontWeight: "800" },
});
