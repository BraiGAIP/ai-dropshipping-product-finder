import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import Slider from "@react-native-community/slider";
import { DEFAULT_FILTERS, FeedFilters, Fulfillment } from "../hooks/useProductFeed";
import { colors } from "../theme";

type Props = { visible: boolean; value: FeedFilters; onApply: (f: FeedFilters) => void; onClose: () => void };

const LOCATIONS: { id: Fulfillment; label: string }[] = [
  { id: "usa", label: "USA stock" },
  { id: "eu", label: "EU stock" },
  { id: "china", label: "China direct" },
];

function Range({ label, value, display, min, max, step, onChange }: {
  label: string; value: number; display: string; min: number; max: number; step: number; onChange: (v: number) => void;
}) {
  return (
    <View style={s.row}>
      <View style={s.rowHead}>
        <Text style={s.label}>{label}</Text>
        <Text style={s.value}>{display}</Text>
      </View>
      <Slider
        minimumValue={min} maximumValue={max} step={step} value={value} onValueChange={onChange}
        minimumTrackTintColor={colors.accent} maximumTrackTintColor={colors.border} thumbTintColor={colors.accent}
        accessibilityLabel={label}
      />
    </View>
  );
}

/** Bottom-sheet filters. Edits a draft; nothing refetches until Apply. */
export default function FilterDrawer({ visible, value, onApply, onClose }: Props) {
  const [d, setD] = useState(value);
  useEffect(() => { if (visible) setD(value); }, [visible, value]);

  const toggle = (id: Fulfillment) =>
    setD((x) => ({ ...x, fulfillment: x.fulfillment.includes(id) ? x.fulfillment.filter((f) => f !== id) : [...x.fulfillment, id] }));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Close filters">
        <Pressable style={s.sheet} onPress={() => {}}>
          <Text style={s.title}>Filters</Text>
          <Range label="Min profit" value={d.minProfit} display={`$${d.minProfit}`} min={0} max={100} step={5}
            onChange={(v) => setD((x) => ({ ...x, minProfit: v }))} />
          <Range label="Min TRUE score" value={d.minScore} display={`${d.minScore}`} min={0} max={100} step={5}
            onChange={(v) => setD((x) => ({ ...x, minScore: v }))} />
          <Range label="Min 7-day growth" value={d.minGrowth7d ?? 0} display={d.minGrowth7d ? `+${d.minGrowth7d}%` : "Any"}
            min={0} max={1000} step={25} onChange={(v) => setD((x) => ({ ...x, minGrowth7d: v || null }))} />

          <Text style={[s.label, { marginTop: 8 }]}>Fulfillment location</Text>
          {LOCATIONS.map((l) => (
            <View key={l.id} style={s.toggleRow}>
              <Text style={s.toggleLabel}>{l.label}</Text>
              <Switch value={d.fulfillment.includes(l.id)} onValueChange={() => toggle(l.id)}
                trackColor={{ true: colors.accent, false: colors.border }} accessibilityLabel={l.label} />
            </View>
          ))}

          <View style={s.actions}>
            <Pressable style={s.reset} onPress={() => setD({ ...DEFAULT_FILTERS, niche: d.niche, sort: d.sort })} accessibilityRole="button">
              <Text style={s.resetText}>Reset</Text>
            </Pressable>
            <Pressable style={s.apply} onPress={() => { onApply(d); onClose(); }} accessibilityRole="button">
              <Text style={s.applyText}>Apply</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export const activeFilterCount = (f: FeedFilters) =>
  (f.minProfit > 0 ? 1 : 0) + (f.minScore > 0 ? 1 : 0) + (f.minGrowth7d ? 1 : 0) + (f.fulfillment.length ? 1 : 0);

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40, borderTopWidth: 1, borderColor: colors.border },
  title: { color: colors.text, fontSize: 22, fontWeight: "800", marginBottom: 12 },
  row: { marginBottom: 12 },
  rowHead: { flexDirection: "row", justifyContent: "space-between" },
  label: { color: colors.text, fontSize: 15, fontWeight: "600" },
  value: { color: colors.accent, fontSize: 15, fontWeight: "700" },
  toggleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8 },
  toggleLabel: { color: colors.text, fontSize: 15 },
  actions: { flexDirection: "row", gap: 12, marginTop: 20 },
  reset: { flex: 1, borderRadius: 14, paddingVertical: 14, alignItems: "center", borderWidth: 1, borderColor: colors.border },
  resetText: { color: colors.text, fontWeight: "700" },
  apply: { flex: 2, borderRadius: 14, paddingVertical: 14, alignItems: "center", backgroundColor: colors.accent },
  applyText: { color: colors.accentText, fontWeight: "800", fontSize: 16 },
});
