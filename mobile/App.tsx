import { useEffect, useState } from "react";
import { SafeAreaView, StyleSheet, Text } from "react-native";
import { StatusBar } from "expo-status-bar";
import PaywallScreen from "./src/screens/PaywallScreen";
import ProductFeedScreen from "./src/screens/ProductFeedScreen";
import { useSubscription } from "./src/hooks/useSubscription";
import { initPurchases } from "./src/lib/revenuecat";
import { supabase } from "./src/lib/supabase";
import { colors } from "./src/theme";

// v1.3 shell: feed -> gate -> paywall -> unlock. Auth screens come in v1.5.
export default function App() {
  const [userId, setUserId] = useState<string | null>(null);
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

  if (paywall) return <PaywallScreen onClose={() => setPaywall(false)} onUnlocked={sub.refresh} />;

  if (!userId)
    return (
      <SafeAreaView style={s.root}>
        <StatusBar style="light" />
        <Text style={s.title}>AI Product Finder</Text>
        <Text style={s.muted}>Sign in (v1.5) to see today's winners.</Text>
      </SafeAreaView>
    );

  return (
    <>
      <StatusBar style="light" />
      <ProductFeedScreen isPro={sub.isPro} scansLeft={sub.scansLeft} onOpenPaywall={() => setPaywall(true)} />
    </>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 24, justifyContent: "center" },
  title: { color: colors.text, fontSize: 30, fontWeight: "800" },
  muted: { color: colors.muted, fontSize: 15, marginTop: 8 },
});
