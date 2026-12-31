import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Brevo's transactional SMS webhook (delivered, soft/hard bounce…) posts here; the path key is the Vault secret
// `crm_inbound_secret`, checked by sms_delivery_event() (migration 140), which marks sms_log and retries a soft bounce once.
export async function POST(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!/^[0-9a-f]{48}$/.test(key)) return new NextResponse("not found", { status: 404 });
  let body: unknown;
  try { body = await req.json(); } catch { return new NextResponse(null, { status: 400 }); }
  const keep = ["msg_status", "event", "status", "messageId", "message_id", "id", "to", "recipient", "date"];
  const list = (Array.isArray(body) ? body : [body]).slice(0, 50).map((e) => {
    const o: Record<string, unknown> = {};
    if (e && typeof e === "object") for (const k of keep) { const v = (e as Record<string, unknown>)[k]; if (v !== undefined && v !== null) o[k] = String(v).slice(0, 80); }
    return o;
  });
  const supabase = await createClient();
  const { error } = await supabase.rpc("sms_delivery_event", { p_secret: key, p: list });
  if (error) return new NextResponse(error.code === "42501" ? "forbidden" : "error", { status: error.code === "42501" ? 403 : 500 });
  return NextResponse.json({ ok: true });
}
