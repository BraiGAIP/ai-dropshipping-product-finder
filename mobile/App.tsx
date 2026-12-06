import { useEffect, useState } from "react";
import { Alert, Pressable, SafeAreaView, StyleSheet, Text } from "react-native";
import { StatusBar } from "expo-status-bar";
import FeatureGateModal from "./src/components/FeatureGateModal";
import PaywallScreen from "./src/screens/PaywallScreen";
import { useSubscription } from "./src/hooks/useSubscription";
import { initPurchases } from "./src/lib/revenuecat";
import { supabase } from "./src/lib/supabase";
import { colors } from "./src/theme";

// v1.2 shell: proves the gate -> paywall -> unlock loop. Auth screens and the scan feed come in v1.5.
export default function App() {
  const [userId, setUserId] = useState<string | null>(null);
  const [gate, setGate] = useState(false);
  const [paywall, setPaywall] = useState(false);
  const sub = useSubscription(userId);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (userId) initPurchases(userId);
  }, [userId]);

  async function runScan() {
    const { data: allowed, error } = await supabase.rpc("consume_scan");
    if (error) return Alert.alert("Scan failed", error.message);
    if (!allowed) return setGate(true);
    sub.refresh();
    Alert.alert("Scan started", "TRUE scan pipeline arrives in v1.3.");
  }

  if (paywall) return <PaywallScreen onClose={() => setPaywall(false)} onUnlocked={sub.refresh} />;

  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="light" />
      <Text style={s.title}>AI Product Finder</Text>
      {!userId ? (
        <Text style={s.muted}>Sign in (v1.5) to start scanning.</Text>
      ) : (
        <>
          <Text style={s.muted}>
            {sub.isPro ? "Pro · unlimited scans" : `${sub.scansLeft} free scans left this week`} · {sub.credits} credits
          </Text>
          <Pressable style={s.cta} onPress={runScan} accessibilityRole="button">
            <Text style={s.ctaText}>Run TRUE scan</Text>
          </Pressable>
          {!sub.isPro && (
            <Pressable onPress={() => setPaywall(true)} accessibilityRole="button">
              <Text style={s.link}>Go Pro</Text>
            </Pressable>
          )}
        </>
      )}
      <FeatureGateModal
        visible={gate}
        onClose={() => setGate(false)}
        onUpgrade={() => {
          setGate(false);
          setPaywall(true);
        }}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 24, justifyContent: "center" },
  title: { color: colors.text, fontSize: 30, fontWeight: "800" },
  muted: { color: colors.muted, fontSize: 15, marginTop: 8 },
  cta: { backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 16, alignItems: "center", marginTop: 32 },
  ctaText: { color: colors.accentText, fontSize: 17, fontWeight: "800" },
  link: { color: colors.accent, textAlign: "center", marginTop: 16, fontWeight: "600" },
});
