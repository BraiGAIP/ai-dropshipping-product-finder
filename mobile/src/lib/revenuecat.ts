import { Platform } from "react-native";
import Purchases from "react-native-purchases";

export const ENTITLEMENT = "pro_access";
export const CREDITS_OFFERING = "credits";

let configured = false;

/** Call once after Supabase sign-in. app_user_id MUST be the Supabase user id (webhook maps on it). */
export async function initPurchases(userId: string) {
  if (!configured) {
    const apiKey = Platform.OS === "ios" ? process.env.EXPO_PUBLIC_RC_IOS_KEY : process.env.EXPO_PUBLIC_RC_ANDROID_KEY;
    Purchases.configure({ apiKey: apiKey!, appUserID: userId });
    configured = true;
  } else {
    await Purchases.logIn(userId);
  }
}

export async function resetPurchases() {
  if (configured) await Purchases.logOut();
}
