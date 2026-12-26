import "server-only";
import { fetchAll } from "@/lib/fetchAll";
import type { SupabaseClient } from "@supabase/supabase-js";

// «Συγχρονισμός Brevo»: takes the email campaign the admin picks (default: the most recent sent one) and reads, for the CRM leads that were emailed
// (a lead event of kind «email»), what each one did in that campaign only. It warms them up: opened → «Κανονικό» (only from «Κρύο»), clicked → «Ζεστό». Heat never goes down.
// An unsubscribe or a blocked address sets «do_not_contact»; a hard bounce is noted once.
const API = "https://api.brevo.com/v3";
type Ev = { campaignId?: number };
type Stats = { opened?: Ev[]; clicked?: Ev[]; unsubscriptions?: { userUnsubscription?: Ev[]; adminUnsubscription?: Ev[] }; hardBounces?: Ev[] };
type Contact = { emailBlacklisted?: boolean; statistics?: Stats };
type Lead = { id: string; email: string; heat: string; do_not_contact: boolean };

export type BrevoSync = { campaign?: string; checked: number; opened: number; clicked: number; warmed: number; hot: number; unsub: number; bounced: number; missing: number; error?: string };

export type BrevoCampaign = { id: number; name: string; sentDate?: string };

/** The latest sent email campaigns, newest first (for the campaign picker of «Συγχρονισμός Brevo»). */
export async function listSentCampaigns(limit = 15): Promise<{ campaigns: BrevoCampaign[]; error?: string }> {
  const key = process.env.BREVO_API_KEY;
  if (!key) return { campaigns: [], error: "Λείπει το BREVO_API_KEY." };
  const r = await fetch(`${API}/emailCampaigns?status=sent&limit=${limit}&sort=desc&excludeHtmlContent=true`, { headers: { "api-key": key, accept: "application/json" }, cache: "no-store" });
  if (!r.ok) return { campaigns: [], error: `Brevo ${r.status}` };
  const j = (await r.json()) as { campaigns?: BrevoCampaign[] };
  return { campaigns: (j.campaigns ?? []).map(({ id, name, sentDate }) => ({ id, name, sentDate })) };
}

/** campaignId: the campaign the admin picked; without it, the most recent sent one. */
export async function syncLeadsFromBrevo(supabase: SupabaseClient, campaignId?: number): Promise<BrevoSync> {
  const out: BrevoSync = { checked: 0, opened: 0, clicked: 0, warmed: 0, hot: 0, unsub: 0, bounced: 0, missing: 0 };
  const key = process.env.BREVO_API_KEY;
  if (!key) return { ...out, error: "Λείπει το BREVO_API_KEY." };
  const cr = campaignId
    ? await fetch(`${API}/emailCampaigns/${campaignId}?excludeHtmlContent=true`, { headers: { "api-key": key, accept: "application/json" }, cache: "no-store" })
    : await fetch(`${API}/emailCampaigns?status=sent&limit=1&sort=desc&excludeHtmlContent=true`, { headers: { "api-key": key, accept: "application/json" }, cache: "no-store" });
  if (!cr.ok) return { ...out, error: `Brevo ${cr.status}` };
  const cj = (await cr.json()) as { id?: number; name?: string; campaigns?: { id: number; name: string }[] };
  const camp = campaignId ? (cj.id ? { id: cj.id, name: cj.name ?? "" } : undefined) : cj.campaigns?.[0];
  if (!camp) return { ...out, error: "Δεν βρέθηκε σταλμένη καμπάνια." };
  const campId = camp.id, campName = camp.name;
  out.campaign = campName.replace(/\s*[([](draft|πρόχειρο|προσχέδιο)[)\]]\s*/gi, " ").trim(); // sent campaigns may keep a draft marker in their name
  const inCamp = (a?: Ev[]) => (a ?? []).some((e) => e.campaignId === campId);
  const { data: ev } = { data: await fetchAll((a, b) => supabase.from("lead_events").select("lead_id").eq("kind", "email").order("id").range(a, b)) };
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
    const opened = inCamp(s.opened), clicked = inCamp(s.clicked);
    const bounced = inCamp(s.hardBounces);
    // Brevo also blocks an address after a hard bounce: that is a bad address, not an unsubscribe.
    const unsub = inCamp(s.unsubscriptions?.userUnsubscription) || (!!c.emailBlacklisted && !(s.hardBounces?.length));
    if (opened) out.opened++;
    if (clicked) out.clicked++;
    const upd: Record<string, unknown> = {};
    const events: string[] = [];
    if (clicked && l.heat !== "hot") { upd.heat = "hot"; out.hot++; events.push(`Brevo: πάτησε το link στην καμπάνια «${campName}» → Ζεστό.`); }
    else if ((opened || clicked) && l.heat === "cold") { upd.heat = "normal"; out.warmed++; events.push(`Brevo: άνοιξε την καμπάνια «${campName}» → Κανονικό.`); }
    if (unsub && !l.do_not_contact) { upd.do_not_contact = true; out.unsub++; events.push(`Brevo: διαγράφηκε από τα emails («${campName}») → «Να μην επικοινωνήσουμε».`); }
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
