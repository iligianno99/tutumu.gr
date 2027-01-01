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
