import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Brevo inbound parsing posts emails sent to log@crm.tutumu.gr here ({items: [...]}); the path key is the Vault secret
// `crm_inbound_secret`, checked by crm_inbound_email(), which writes matching emails into the leads' history.
// Only the fields it needs are passed on (no HTML, headers or attachments).
export async function POST(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!/^[0-9a-f]{48}$/.test(key)) return new NextResponse("not found", { status: 404 });
  let body: { items?: Record<string, unknown>[] };
  try { body = await req.json(); } catch { return new NextResponse(null, { status: 400 }); }
  const keep = ["From", "To", "Cc", "Subject", "RawTextBody", "ExtractedMarkdownMessage", "MessageId", "SentAtDate"];
  // Only the names of Brevo's own headers (to tell a Brevo campaign or email from a plain one), never their values.
  const brevoHeaders = (h: unknown) => {
    const names = Array.isArray(h) ? h.map((x) => String((x as { Name?: string; name?: string })?.Name ?? (x as { name?: string })?.name ?? "")) : h && typeof h === "object" ? Object.keys(h) : [];
    return Object.fromEntries(names.filter((n) => /^x-(mailin|sib)/i.test(n)).slice(0, 20).map((n) => [n, "1"]));
  };
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 50).map((it) => {
    const o: Record<string, unknown> = {};
    for (const k of keep) if (it[k] !== undefined) o[k] = typeof it[k] === "string" ? String(it[k]).slice(0, 20000) : it[k];
    o.Headers = brevoHeaders(it.Headers);
    return o;
  });
  const supabase = await createClient();
  const { error } = await supabase.rpc("crm_inbound_email", { p_secret: key, p: { items } });
  if (error) return new NextResponse(error.code === "42501" ? "forbidden" : "error", { status: error.code === "42501" ? 403 : 500 });
  return NextResponse.json({ ok: true });
}
