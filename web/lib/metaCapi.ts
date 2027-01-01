import "server-only";
import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE } from "@/lib/site";

// Meta Conversions API, server side only, no cookies and no Pixel (owner 01/01/2027). A new account that came from a Meta ad
// click (fbclid kept as `fbc`, migration 145) is reported once as CompleteRegistration (content_category driver|business) when it first gets a session
// (email confirmation or Google sign-in). Sent: fbc, the browser's user agent and the account id as event_id; never email,
// name, phone or IP. Needs META_PIXEL_ID (dataset id) and META_CAPI_TOKEN in Vercel; META_TEST_CODE sends to «Test events».
export const metaCapiOn = () => Boolean(process.env.META_PIXEL_ID && process.env.META_CAPI_TOKEN);

export async function reportMetaSignup(supabase: SupabaseClient, userId: string) {
  const pixel = process.env.META_PIXEL_ID, token = process.env.META_CAPI_TOKEN;
  if (!pixel || !token || !/^\d{5,20}$/.test(pixel)) return;
  try {
    const { data: fbc } = await supabase.rpc("my_meta_signup");
    if (typeof fbc !== "string" || !fbc) return;
    const ua = ((await headers()).get("user-agent") ?? "").slice(0, 400);
    // Drivers and businesses are told apart with content_category (custom conversions «Εγγραφή οδηγού» / «Εγγραφή επιχείρησης»).
    const { data: prof } = await supabase.from("profiles").select("role").eq("id", userId).single();
    const biz = prof?.role === "business";
    const test = process.env.META_TEST_CODE;
    const r = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({
        data: [{ event_name: "CompleteRegistration", event_time: Math.floor(Date.now() / 1000), event_id: userId,
          action_source: "website", event_source_url: `${SITE}/eggrafi${biz ? "/epixeirisi" : ""}`, user_data: { fbc, client_user_agent: ua || undefined },
          custom_data: { content_category: biz ? "business" : "driver", content_name: biz ? "Εγγραφή επιχείρησης" : "Εγγραφή οδηγού" } }],
        ...(test ? { test_event_code: test } : {}),
      }),
      signal: AbortSignal.timeout(4000),
    });
    await supabase.rpc("my_meta_signup_done", { p_ok: r.ok });
  } catch { /* reporting to Meta must never block sign-in */ }
}

// Admin test from Στατιστικά → Διαφημίσεις: two CompleteRegistration events (driver + business) sent only to «Test events»
// with the code typed in; a made-up fbc, no real account. Returns how many Meta accepted.
export async function sendMetaTest(code: string): Promise<{ ok: boolean; msg: string }> {
  const pixel = process.env.META_PIXEL_ID, token = process.env.META_CAPI_TOKEN;
  if (!pixel || !token) return { ok: false, msg: "Δεν έχει στηθεί η σύνδεση." };
  const now = Math.floor(Date.now() / 1000);
  const ua = ((await headers()).get("user-agent") ?? "tutumu-test").slice(0, 400);
  const ev = (cat: "driver" | "business") => ({
    event_name: "CompleteRegistration", event_time: now, event_id: `test-${cat}-${now}`, action_source: "website",
    event_source_url: `${SITE}/eggrafi${cat === "business" ? "/epixeirisi" : ""}`,
    user_data: { fbc: `fb.1.${now * 1000}.tutumuTest`, client_user_agent: ua },
    custom_data: { content_category: cat, content_name: cat === "business" ? "Εγγραφή επιχείρησης" : "Εγγραφή οδηγού" },
  });
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events`, {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ data: [ev("driver"), ev("business")], test_event_code: code }), signal: AbortSignal.timeout(6000),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) return { ok: true, msg: `Η Meta δέχτηκε ${j.events_received ?? 2} δοκιμαστικά συμβάντα (οδηγός και επιχείρηση). Δες τα στο Test events.` };
    return { ok: false, msg: `Η Meta απάντησε: ${String(j?.error?.message ?? r.status).slice(0, 200)}` };
  } catch { return { ok: false, msg: "Δεν απάντησε η Meta. Δοκίμασε ξανά." }; }
}
