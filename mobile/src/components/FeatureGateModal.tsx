import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";

type Props = {
  visible: boolean;
  title?: string;
  message?: string;
  onUpgrade: () => void;
  onClose: () => void;
};

/** Shown when a free user hits a locked feature or the 3 scans/week limit. */
export default function FeatureGateModal({
  visible,
  title = "Weekly free scans used",
  message = "You've used all 3 free TRUE scans this week. Go Pro for unlimited scans, 1-click import and AI video hooks.",
  onUpgrade,
  onClose,
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Dismiss">
        <Pressable style={s.sheet} onPress={() => {}}>
          <Text style={s.lock} accessibilityElementsHidden>🔒</Text>
          <Text style={s.title}>{title}</Text>
          <Text style={s.message}>{message}</Text>
          <Pressable style={s.cta} onPress={onUpgrade} accessibilityRole="button">
            <Text style={s.ctaText}>See Pro plans</Text>
          </Pressable>
          <Pressable onPress={onClose} accessibilityRole="button">
            <Text style={s.later}>Maybe later</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 40, borderTopWidth: 1, borderColor: colors.border,
  },
  lock: { fontSize: 32, textAlign: "center" },
  title: { color: colors.text, fontSize: 22, fontWeight: "800", textAlign: "center", marginTop: 8 },
  message: { color: colors.muted, fontSize: 15, textAlign: "center", marginTop: 8, lineHeight: 21 },
  cta: { backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 16, alignItems: "center", marginTop: 24 },
  ctaText: { color: colors.accentText, fontSize: 17, fontWeight: "800" },
  later: { color: colors.muted, textAlign: "center", marginTop: 16 },
});
