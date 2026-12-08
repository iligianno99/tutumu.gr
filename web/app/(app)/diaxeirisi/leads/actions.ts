"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { STAGES, KINDS, CONSENT } from "@/lib/leads";

const s = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const orNull = (v: string) => (v ? v : null);
const ymd = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const STAGE_KEYS = [...STAGES.map((x) => x.k), "lost"] as string[];
const back = (path: string, msg: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);

function fields(f: FormData) {
  const consent = s(f, "consent");
  const mrr = Number(s(f, "mrr").replace(",", "."));
  return {
    name: s(f, "name", 160), type: orNull(s(f, "type")), area: orNull(s(f, "area", 80)), address: orNull(s(f, "address")),
    contact_name: orNull(s(f, "contact_name", 120)), phone: orNull(s(f, "phone", 30)), email: orNull(s(f, "email", 160).toLowerCase()),
    website: orNull(s(f, "website")), source: orNull(s(f, "source", 80)),
    consent: consent in CONSENT ? consent : "cold", consent_note: orNull(s(f, "consent_note")),
    do_not_contact: f.get("do_not_contact") === "on",
    next_action: orNull(s(f, "next_action", 200)), next_at: ymd(s(f, "next_at")),
    notes: orNull(s(f, "notes", 4000)), plan: orNull(s(f, "plan", 80)), mrr: Number.isFinite(mrr) && mrr > 0 ? mrr : null,
  };
}

export async function createLead(f: FormData) {
  await requireRole("admin");
  const row = fields(f);
  if (!row.name) back("/diaxeirisi/leads/neo", "Συμπλήρωσε το όνομα της επιχείρησης.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("leads").insert(row).select("id").single();
  if (error || !data) back("/diaxeirisi/leads/neo", "Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  revalidatePath("/diaxeirisi/leads");
  redirect(`/diaxeirisi/leads/${data!.id}?ok=new`);
}

// One lead per line: Όνομα; Είδος; Περιοχή; Τηλέφωνο; Email; Υπεύθυνος (separators ; , or tab). A header line is skipped.
export async function importLeads(f: FormData) {
  await requireRole("admin");
  const source = orNull(s(f, "source", 80));
  const lines = String(f.get("rows") ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 500);
  const rows = lines
    .map((l) => l.split(/\t|;|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.replace(/^"|"$/g, "").trim()))
    .filter((c) => c[0] && !/^(όνομα|ονομα|name|επωνυμία)$/i.test(c[0]))
    .map((c) => ({ name: c[0].slice(0, 160), type: orNull(c[1] ?? ""), area: orNull((c[2] ?? "").slice(0, 80)), phone: orNull((c[3] ?? "").slice(0, 30)), email: orNull((c[4] ?? "").toLowerCase().slice(0, 160)), contact_name: orNull((c[5] ?? "").slice(0, 120)), source }));
  if (!rows.length) back("/diaxeirisi/leads/neo", "Δεν βρέθηκαν γραμμές για εισαγωγή.");
  const supabase = await createClient();
  const { error } = await supabase.from("leads").insert(rows);
  if (error) back("/diaxeirisi/leads/neo", "Η εισαγωγή απέτυχε. Έλεγξε τη μορφή των γραμμών.");
  revalidatePath("/diaxeirisi/leads");
  redirect(`/diaxeirisi/leads?ok=${rows.length}`);
}

export async function updateLead(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  const row = fields(f);
  if (!row.name) back(`/diaxeirisi/leads/${id}?edit=1`, "Συμπλήρωσε το όνομα της επιχείρησης.");
  const supabase = await createClient();
  await supabase.from("leads").update(row).eq("id", id);
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(`/diaxeirisi/leads/${id}?ok=saved`);
}

export async function setStage(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  const stage = s(f, "stage", 20);
  if (!STAGE_KEYS.includes(stage)) return;
  const lost_reason = orNull(s(f, "lost_reason", 300));
  if (stage === "lost" && !lost_reason) back(`/diaxeirisi/leads/${id}?xathike=1`, "Γράψε τον λόγο που χάθηκε.");
  const supabase = await createClient();
  const upd: Record<string, unknown> = { stage, lost_reason: stage === "lost" ? lost_reason : null };
  if (stage === "paying") { const mrr = Number(s(f, "mrr").replace(",", ".")); if (mrr > 0) upd.mrr = mrr; const plan = s(f, "plan", 80); if (plan) upd.plan = plan; }
  await supabase.from("leads").update(upd).eq("id", id);
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(`/diaxeirisi/leads/${id}?ok=stage`);
}

// Log a contact (call, message, meeting, note) and optionally set the next action. The first contact moves "Νέο" to "Επαφή".
export async function logContact(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  const kind = s(f, "kind", 20);
  if (!KINDS.some(([k]) => k === kind)) return;
  const body = orNull(s(f, "body", 2000));
  const supabase = await createClient();
  await supabase.from("lead_events").insert({ lead_id: id, kind, body });
  const upd: Record<string, unknown> = {};
  if (f.has("next_action")) { upd.next_action = orNull(s(f, "next_action", 200)); upd.next_at = ymd(s(f, "next_at")); }
  const { data: l } = await supabase.from("leads").select("stage").eq("id", id).single();
  if (l?.stage === "new" && kind !== "note") upd.stage = "contacted";
  if (Object.keys(upd).length) await supabase.from("leads").update(upd).eq("id", id);
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(`/diaxeirisi/leads/${id}?ok=log`);
}

export async function linkBusiness(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  const biz = orNull(s(f, "business_id", 40));
  const supabase = await createClient();
  const { error } = await supabase.from("leads").update({ business_id: biz }).eq("id", id);
  if (error) back(`/diaxeirisi/leads/${id}`, "Η επιχείρηση είναι ήδη συνδεδεμένη με άλλο lead.");
  if (biz) {
    const { data: b } = await supabase.from("businesses").select("status").eq("id", biz).single();
    const { data: l } = await supabase.from("leads").select("stage").eq("id", id).single();
    const ix = ["new", "contacted", "demo", "lost"].includes(l?.stage ?? "") ? (b?.status === "active" ? "active" : "signed") : null;
    if (ix) await supabase.from("leads").update({ stage: ix }).eq("id", id);
    await supabase.from("lead_events").insert({ lead_id: id, kind: "system", body: "Συνδέθηκε χειροκίνητα με επιχείρηση." });
  }
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(`/diaxeirisi/leads/${id}?ok=link`);
}

export async function deleteLead(f: FormData) {
  await requireRole("admin");
  const supabase = await createClient();
  await supabase.from("leads").delete().eq("id", s(f, "id", 40));
  revalidatePath("/diaxeirisi/leads");
  redirect("/diaxeirisi/leads?ok=deleted");
}
