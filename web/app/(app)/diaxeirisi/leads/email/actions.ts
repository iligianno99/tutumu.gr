"use server";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { INBOUND_BASE, INBOUND_DOMAIN, brevo, inboundHook } from "@/lib/inbound";

/** Registers the webhook with Brevo: emails to *@crm.tutumu.gr are posted to /api/inbound/<secret>. */
export async function setupInbound() {
  await requireRole("admin");
  const supabase = await createClient();
  const { data: secret, error } = await supabase.rpc("crm_inbound_secret");
  if (error || !secret) redirect("/diaxeirisi/leads/email?error=" + encodeURIComponent("Δεν βρέθηκε ο κωδικός στη βάση."));
  const cur = await inboundHook();
  if (cur.ok) redirect("/diaxeirisi/leads/email?ok=1");
  const r = await brevo("/webhooks", { method: "POST", body: JSON.stringify({ type: "inbound", events: ["inboundEmailProcessed"], url: `${INBOUND_BASE}/api/inbound/${secret}`, domain: INBOUND_DOMAIN, description: "Tutumu CRM: emails into the lead history" }) });
  if (!r.ok) {
    const t = (await r.text()).slice(0, 200);
    redirect("/diaxeirisi/leads/email?error=" + encodeURIComponent(`Το Brevo δεν το δέχτηκε (${r.status}): ${t}`));
  }
  redirect("/diaxeirisi/leads/email?ok=1");
}
