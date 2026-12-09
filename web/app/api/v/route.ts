import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { visitFp } from "@/lib/visits";
import { classify } from "@/lib/channels";

// One page view (sent by components/VisitTracker as JSON {p, r?, q?}). The first view of a page load carries the referrer
// and query string; its channel is stored on the session only if the session has none yet. Returns nothing; failures are ignored.
export async function POST(req: Request) {
  const raw = (await req.text()).slice(0, 2500);
  let path = raw, ref: string | undefined, query: string | undefined;
  if (raw.startsWith("{")) { try { const j = JSON.parse(raw); path = String(j.p ?? ""); ref = typeof j.r === "string" ? j.r : undefined; query = typeof j.q === "string" ? j.q : undefined; } catch { return new NextResponse(null, { status: 204 }); } }
  path = path.slice(0, 300);
  const fp = await visitFp();
  if (fp && path.startsWith("/") && !path.startsWith("/api")) {
    const c = ref !== undefined || query !== undefined ? classify(ref ?? "", query ?? "") : null;
    const supabase = await createClient();
    await supabase.rpc("track_visit", { p_fp: fp, p_path: path, p_channel: c?.channel ?? null, p_source: c?.source ?? null, p_campaign: c?.campaign ?? null });
  }
  return new NextResponse(null, { status: 204 });
}
