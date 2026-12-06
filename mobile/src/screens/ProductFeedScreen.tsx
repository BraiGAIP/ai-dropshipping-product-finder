import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import ProductCard from "../components/ProductCard";
import FilterDrawer, { activeFilterCount } from "../components/FilterDrawer";
import FeatureGateModal from "../components/FeatureGateModal";
import { DEFAULT_FILTERS, FeedFilters, FeedProduct, Niche, useProductFeed } from "../hooks/useProductFeed";
import { supabase } from "../lib/supabase";
import { colors } from "../theme";

type Tab = { id: string; label: string; niche: Niche | null; sort: FeedFilters["sort"] };
const TABS: Tab[] = [
  { id: "all", label: "All", niche: null, sort: "score" },
  { id: "trending", label: "🔥 Trending Now", niche: null, sort: "growth" },
  { id: "health_beauty", label: "Health & Beauty", niche: "health_beauty", sort: "score" },
  { id: "pets", label: "Pets", niche: "pets", sort: "score" },
  { id: "kids", label: "Kids", niche: "kids", sort: "score" },
  { id: "smart_gadgets", label: "Smart Gadgets", niche: "smart_gadgets", sort: "score" },
];

type Props = { isPro: boolean; scansLeft: number; onOpenPaywall: () => void };

export default function ProductFeedScreen({ isPro, scansLeft, onOpenPaywall }: Props) {
  const [filters, setFilters] = useState<FeedFilters>(DEFAULT_FILTERS);
  const [tab, setTab] = useState("all");
  const [drawer, setDrawer] = useState(false);
  const [gate, setGate] = useState<{ title: string; message: string } | null>(null);
  const [angles, setAngles] = useState<{ product: FeedProduct; hooks: { hook: string; angle: string | null }[] } | null>(null);
  const feed = useProductFeed(filters, isPro);

  const selectTab = (t: Tab) => {
    setTab(t.id);
    setFilters((f) => ({ ...f, niche: t.niche, sort: t.sort }));
  };

  const onUnlock = useCallback(async (p: FeedProduct) => {
    try {
      if (!(await feed.unlock(p.id))) {
        setGate({ title: "Weekly free unlocks used", message: "You've unlocked 3 products this week. Go Pro to see every winner, with full margins and suppliers." });
      }
    } catch (e) {
      Alert.alert("Unlock failed", (e as Error).message);
    }
  }, [feed]);

  const onImport = useCallback((p: FeedProduct) => {
    if (!isPro) return setGate({ title: "1-Click Import is Pro", message: "Push products straight to Shopify or TikTok Shop with Pro." });
    Alert.alert("1-Click Import", `Store sync drawer for "${p.title}" ships in v1.4.`); // ponytail: replace with ImportDrawer in v1.4
  }, [isPro]);

  const onAdSpy = useCallback(async (p: FeedProduct) => {
    if (!isPro) return setGate({ title: "Ad Spy is Pro", message: "See competitor ad hooks and winning angles with Pro." });
    const { data } = await supabase.from("ad_hooks").select("hook, angle").eq("product_id", p.id).limit(20);
    setAngles({ product: p, hooks: data ?? [] });
  }, [isPro]);

  const renderItem = useCallback(
    ({ item }: { item: FeedProduct }) => (
      <ProductCard product={item} onImport={onImport} onAdSpy={onAdSpy} onToggleSave={feed.toggleSave} onUnlock={onUnlock} />
    ),
    [onImport, onAdSpy, feed.toggleSave, onUnlock],
  );

  const nFilters = activeFilterCount(filters);

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Text style={s.h1}>Winners</Text>
        <Pressable onPress={isPro ? undefined : onOpenPaywall} accessibilityRole="button"
          style={[s.tier, isPro ? s.tierPro : s.tierFree]}>
          <Text style={[s.tierText, isPro && { color: colors.bg }]}>{isPro ? "PRO" : `FREE · ${scansLeft} left`}</Text>
        </Pressable>
        <Pressable onPress={() => setDrawer(true)} style={s.filterBtn} accessibilityRole="button" accessibilityLabel="Filters">
          <Text style={s.filterText}>⚙︎ Filters{nFilters ? ` (${nFilters})` : ""}</Text>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tabs} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {TABS.map((t) => (
          <Pressable key={t.id} onPress={() => selectTab(t)} style={[s.tab, tab === t.id && s.tabActive]}
            accessibilityRole="tab" accessibilityState={{ selected: tab === t.id }}>
            <Text style={[s.tabText, tab === t.id && { color: colors.accentText }]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {feed.newCount > 0 && (
        <Pressable style={s.newBanner} onPress={feed.refresh} accessibilityRole="button">
          <Text style={s.newText}>↑ {feed.newCount} new product{feed.newCount > 1 ? "s" : ""}</Text>
        </Pressable>
      )}

      <FlatList
        data={feed.items}
        keyExtractor={(p) => p.id}
        renderItem={renderItem}
        onEndReached={feed.loadMore}
        onEndReachedThreshold={0.5}
        initialNumToRender={4}
        windowSize={7}
        removeClippedSubviews
        refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={feed.refresh} tintColor={colors.accent} />}
        ListFooterComponent={feed.loading ? <ActivityIndicator color={colors.accent} style={{ margin: 24 }} /> : undefined}
        ListEmptyComponent={
          !feed.refreshing ? (
            <Text style={s.empty}>{feed.error ? `Could not load feed: ${feed.error}` : "No products match these filters yet."}</Text>
          ) : undefined
        }
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 40 }}
      />

      <FilterDrawer visible={drawer} value={filters} onApply={setFilters} onClose={() => setDrawer(false)} />
      <FeatureGateModal visible={!!gate} title={gate?.title} message={gate?.message}
        onClose={() => setGate(null)} onUpgrade={() => { setGate(null); onOpenPaywall(); }} />

      <Modal visible={!!angles} transparent animationType="slide" onRequestClose={() => setAngles(null)}>
        <Pressable style={s.backdrop} onPress={() => setAngles(null)}>
          <Pressable style={s.sheet} onPress={() => {}}>
            <Text style={s.sheetTitle}>Ad angles · {angles?.product.title}</Text>
            {angles?.hooks.length ? (
              angles.hooks.map((h, i) => (
                <View key={i} style={s.hook}>
                  {h.angle && <Text style={s.hookAngle}>{h.angle}</Text>}
                  <Text style={s.hookText}>“{h.hook}”</Text>
                </View>
              ))
            ) : (
              <Text style={s.empty}>No angles generated yet for this product.</Text>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  h1: { color: colors.text, fontSize: 28, fontWeight: "900", flex: 1 },
  tier: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  tierPro: { backgroundColor: colors.success },
  tierFree: { borderWidth: 1, borderColor: colors.border },
  tierText: { color: colors.text, fontSize: 12, fontWeight: "800" },
  filterBtn: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: colors.card },
  filterText: { color: colors.text, fontSize: 13, fontWeight: "700" },
  tabs: { flexGrow: 0, marginTop: 12, marginBottom: 4 },
  tab: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.card },
  tabActive: { backgroundColor: colors.accent },
  tabText: { color: colors.muted, fontWeight: "700", fontSize: 13 },
  newBanner: { alignSelf: "center", backgroundColor: colors.accent, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, marginVertical: 6 },
  newText: { color: colors.accentText, fontWeight: "800" },
  empty: { color: colors.muted, textAlign: "center", margin: 32 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40, maxHeight: "75%" },
  sheetTitle: { color: colors.text, fontSize: 18, fontWeight: "800", marginBottom: 12 },
  hook: { paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border },
  hookAngle: { color: colors.accent, fontSize: 12, fontWeight: "800", textTransform: "uppercase" },
  hookText: { color: colors.text, fontSize: 15, marginTop: 2 },
});
