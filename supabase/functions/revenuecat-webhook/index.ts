// RevenueCat -> Supabase webhook. Deployed with verify_jwt = false; auth via shared header secret.
// Set REVENUECAT_WEBHOOK_AUTH (Supabase secret) to the same value as the
// "Authorization header value" in RevenueCat > Integrations > Webhooks.
// ponytail: shared-secret header only; add HMAC (X-RevenueCat-Webhook-Signature) if the secret ever leaks or policy requires it.
import { createClient } from "npm:@supabase/supabase-js@2";

const expected = Deno.env.get("REVENUECAT_WEBHOOK_AUTH") ?? "";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const enc = new TextEncoder();

function safeEqual(a: string, b: string): boolean {
  const x = enc.encode(a), y = enc.encode(b);
  if (x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
  if (!expected || !safeEqual(req.headers.get("authorization") ?? "", expected)) {
    return new Response("unauthorized", { status: 401 });
  }
  const body = await req.json().catch(() => null);
  if (!body?.event?.id || !body.event.type) return new Response("bad request", { status: 400 });

  const { data, error } = await db.rpc("apply_revenuecat_event", { ev: body.event });
  if (error) {
    console.error("apply_revenuecat_event failed", error.message);
    return new Response("error", { status: 500 }); // RevenueCat retries
  }
  return Response.json({ result: data });
});
