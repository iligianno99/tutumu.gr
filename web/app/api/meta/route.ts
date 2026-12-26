import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Meta webhooks (Messenger and Instagram messages of the Tutumu Page / Instagram account) for the CRM.
// GET: subscription check (hub.verify_token = Vault `meta_verify_token`). POST: meta_inbound() checks the
// X-Hub-Signature-256 against Vault `meta_app_secret` and writes the messages (migration 113). With META_PAGE_TOKEN
// set, the senders' names and Instagram usernames are looked up first, so unknown senders can be recognised.
const GRAPH = "https://graph.facebook.com/v21.0";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const mode = u.searchParams.get("hub.mode"), token = u.searchParams.get("hub.verify_token"), challenge = u.searchParams.get("hub.challenge");
  if (mode !== "subscribe" || !token || !challenge) return new NextResponse("bad request", { status: 400 });
  const supabase = await createClient();
  const { data } = await supabase.rpc("meta_verify", { p_token: token });
  return data ? new NextResponse(challenge, { status: 200, headers: { "content-type": "text/plain" } }) : new NextResponse("forbidden", { status: 403 });
}

type Msg = { sender?: { id?: string }; recipient?: { id?: string }; message?: { is_echo?: boolean } };

async function names(raw: string): Promise<Record<string, { name?: string; username?: string }>> {
  const token = process.env.META_PAGE_TOKEN;
  if (!token) return {};
  let p: { object?: string; entry?: { id?: string; messaging?: Msg[]; changes?: { field?: string; value?: Msg }[] }[] };
  try { p = JSON.parse(raw); } catch { return {}; }
  const ig = p.object === "instagram", ids = new Set<string>();
  for (const e of p.entry ?? []) for (const m of [...(e.messaging ?? []), ...(e.changes ?? []).filter((c) => c.field === "messages" && c.value).map((c) => c.value as Msg)]) {
    const sid = m.message?.is_echo || m.sender?.id === e.id ? m.recipient?.id : m.sender?.id;
    if (sid && sid !== e.id) ids.add(sid);
  }
  const out: Record<string, { name?: string; username?: string }> = {};
  await Promise.all([...ids].slice(0, 10).map(async (id) => {
    try {
      const r = await fetch(`${GRAPH}/${id}?fields=${ig ? "name,username" : "first_name,last_name"}&access_token=${encodeURIComponent(token)}`, { cache: "no-store", signal: AbortSignal.timeout(4000) });
      if (!r.ok) return;
      const j = (await r.json()) as { name?: string; username?: string; first_name?: string; last_name?: string };
      out[id] = { name: j.name ?? ([j.first_name, j.last_name].filter(Boolean).join(" ") || undefined), username: j.username };
    } catch { /* names are optional */ }
  }));
  return out;
}

export async function POST(req: Request) {
  const raw = await req.text();
  const sig = req.headers.get("x-hub-signature-256");
  if (!sig || raw.length > 500_000) return new NextResponse("forbidden", { status: 403 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("meta_inbound", { p_body: raw, p_sig: sig, p_names: await names(raw) });
  if (data === -1) return new NextResponse("forbidden", { status: 403 }); // signature did not match
  if (error) return new NextResponse(error.code === "42501" ? "forbidden" : "error", { status: error.code === "42501" ? 403 : 500 });
  return new NextResponse("ok");
}
