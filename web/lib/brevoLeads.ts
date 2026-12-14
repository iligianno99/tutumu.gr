import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Reads Brevo's per-contact email stats for the CRM leads that were emailed (a lead event of kind «email»)
// and warms them up: opened → «Κανονικό» (only from «Κρύο»), clicked → «Ζεστό». Heat never goes down.
// An unsubscribe or a blocked address sets «do_not_contact»; a hard bounce is noted once.
const API = "https://api.brevo.com/v3";
type Stats = { opened?: unknown[]; clicked?: unknown[]; unsubscriptions?: { userUnsubscription?: unknown[]; adminUnsubscription?: unknown[] }; hardBounces?: unknown[] };
type Contact = { emailBlacklisted?: boolean; statistics?: Stats };
type Lead = { id: string; email: string; heat: string; do_not_contact: boolean };

export type BrevoSync = { checked: number; opened: number; clicked: number; warmed: number; hot: number; unsub: number; bounced: number; missing: number; error?: string };

export async function syncLeadsFromBrevo(supabase: SupabaseClient): Promise<BrevoSync> {
  const out: BrevoSync = { checked: 0, opened: 0, clicked: 0, warmed: 0, hot: 0, unsub: 0, bounced: 0, missing: 0 };
  const key = process.env.BREVO_API_KEY;
  if (!key) return { ...out, error: "Λείπει το BREVO_API_KEY." };
  const { data: ev } = await supabase.from("lead_events").select("lead_id").eq("kind", "email").limit(10000);
  const ids = [...new Set((ev ?? []).map((e) => e.lead_id as string))];
  if (!ids.length) return out;
  const leads: Lead[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await supabase.from("leads").select("id, email, heat, do_not_contact").in("id", ids.slice(i, i + 200)).not("email", "is", null);
    leads.push(...((data ?? []) as Lead[]));
  }
  const { data: notes } = await supabase.from("lead_events").select("lead_id, body").eq("kind", "system").like("body", "Brevo:%").in("lead_id", leads.map((l) => l.id));
  const noted = new Set((notes ?? []).map((n) => `${n.lead_id}|${n.body}`));

  async function one(l: Lead) {
    const r = await fetch(`${API}/contacts/${encodeURIComponent(l.email)}`, { headers: { "api-key": key!, accept: "application/json" }, cache: "no-store" });
    if (r.status === 404) { out.missing++; return; }
    if (!r.ok) throw new Error(`Brevo ${r.status}`);
    const c = (await r.json()) as Contact;
    out.checked++;
    const s = c.statistics ?? {};
    const opened = (s.opened?.length ?? 0) > 0, clicked = (s.clicked?.length ?? 0) > 0;
    const bounced = (s.hardBounces?.length ?? 0) > 0;
    // Brevo also blocks an address after a hard bounce: that is a bad address, not an unsubscribe.
    const unsub = (s.unsubscriptions?.userUnsubscription?.length ?? 0) > 0 || (!!c.emailBlacklisted && !bounced);
    if (opened) out.opened++;
    if (clicked) out.clicked++;
    const upd: Record<string, unknown> = {};
    const events: string[] = [];
    if (clicked && l.heat !== "hot") { upd.heat = "hot"; out.hot++; events.push("Brevo: πάτησε το link του email → Ζεστό."); }
    else if ((opened || clicked) && l.heat === "cold") { upd.heat = "normal"; out.warmed++; events.push("Brevo: άνοιξε το email → Κανονικό."); }
    if (unsub && !l.do_not_contact) { upd.do_not_contact = true; out.unsub++; events.push("Brevo: διαγράφηκε από τα emails → «Να μην επικοινωνήσουμε»."); }
    if (bounced && !noted.has(`${l.id}|Brevo: το email γύρισε πίσω (hard bounce). Έλεγξε τη διεύθυνση.`)) { out.bounced++; events.push("Brevo: το email γύρισε πίσω (hard bounce). Έλεγξε τη διεύθυνση."); }
    if (Object.keys(upd).length) await supabase.from("leads").update(upd).eq("id", l.id);
    if (events.length) await supabase.from("lead_events").insert(events.map((body) => ({ lead_id: l.id, kind: "system", body })));
  }

  try {
    for (let i = 0; i < leads.length; i += 5) await Promise.all(leads.slice(i, i + 5).map(one));
  } catch (e) {
    return { ...out, error: e instanceof Error ? e.message : "Σφάλμα Brevo" };
  }
  return out;
}
