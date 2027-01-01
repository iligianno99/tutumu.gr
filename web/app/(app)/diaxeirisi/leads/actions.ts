"use server";
import { fetchAll } from "@/lib/fetchAll";
import { leadProfile } from "@/lib/leadProfile";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { STAGES, KINDS, CONSENT, LOST_L, PLATFORM_L, HEAT_L, isOpen, nameKey, phoneKey, spreadDates, SOURCES, socialHandles, actType, actKind } from "@/lib/leads";
import { addDays } from "@/lib/bookings";
import { today } from "@/lib/cars";
import { listSentCampaigns, syncLeadsFromBrevo } from "@/lib/brevoLeads";
import { PLAN_PRICE } from "@/lib/deals";

const s = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const orNull = (v: string) => (v ? v : null);
const ymd = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const STAGE_KEYS = [...STAGES.map((x) => x.k), "lost"] as string[];
/** Next working day (Mon–Fri) after `ymd`, plus `n - 1` more days. */
const nextWorkday = (ymd: string) => { let d = addDays(ymd, 1); while ([0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay())) d = addDays(d, 1); return d; };
const NO_NEXT = "Κάθε ανοιχτό lead χρειάζεται επόμενη ενέργεια με ημερομηνία.";
const back = (path: string, msg: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);

function fields(f: FormData) {
  const consent = s(f, "consent");
  const row = {
    name: s(f, "name", 160), type: orNull(s(f, "type")), area: orNull(s(f, "area", 80)), address: orNull(s(f, "address")),
    contact_name: orNull(s(f, "contact_name", 120)), phone: orNull(s(f, "phone", 30)), email: orNull(s(f, "email", 160).toLowerCase()),
    website: orNull(s(f, "website")), facebook: orNull(s(f, "facebook", 200)), instagram: orNull(s(f, "instagram", 400)), tiktok: orNull(s(f, "tiktok", 200)), source: orNull(s(f, "source", 80)),
    consent: consent in CONSENT ? consent : "cold", consent_note: orNull(s(f, "consent_note")),
    do_not_contact: f.get("do_not_contact") === "on", heat: s(f, "heat") in HEAT_L ? s(f, "heat") : "normal",
    next_action: orNull(s(f, "next_action", 200)), next_at: ymd(s(f, "next_at")),
    platforms: [...new Set(f.getAll("platforms").map(String).filter((k) => k in PLATFORM_L))],
    platforms_other: f.getAll("platforms").includes("other") ? orNull(s(f, "platforms_other", 160)) : null,
    notes: orNull(s(f, "notes", 4000)), plan: orNull(s(f, "plan", 80)),
  };
  return { ...row, profile: leadProfile(row) };
}

export async function createLead(f: FormData) {
  await requireRole("admin");
  const row = fields(f);
  const meta = Number(f.get("meta")) || 0;
  const here = meta > 0 ? `/diaxeirisi/leads/neo?meta=${meta}` : "/diaxeirisi/leads/neo";
  if (!row.name) back(here, "Συμπλήρωσε το όνομα της επιχείρησης.");
  if (!row.next_at) back(here, NO_NEXT);
  if (f.get("force") !== "on") {
    const dup = await duplicates(row.name, row.phone, undefined, row.instagram);
    if (dup.length) back(here, `Υπάρχει ήδη: ${dup.map((d) => d.name).join(", ")}. Αν είναι άλλη επιχείρηση, τσέκαρε «Είναι διαφορετική επιχείρηση».`);
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("leads").insert(row).select("id").single();
  if (error || !data) back(here, "Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  if (meta > 0) await supabase.rpc("meta_link", { p_inbox: meta, p_lead: data!.id }); // made from an Instagram/Messenger sender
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
    .map((c) => ({ name: c[0].slice(0, 160), type: orNull(c[1] ?? ""), area: orNull((c[2] ?? "").slice(0, 80)), phone: orNull((c[3] ?? "").slice(0, 30)), email: orNull((c[4] ?? "").toLowerCase().slice(0, 160)), contact_name: orNull((c[5] ?? "").slice(0, 120)), source, heat: "cold", next_action: "Πρώτη επαφή", next_at: today() }))
    .map((r) => ({ ...r, profile: leadProfile(r) }));
  if (!rows.length) back("/diaxeirisi/leads/neo", "Δεν βρέθηκαν γραμμές για εισαγωγή.");
  const supabase = await createClient();
  // Skip rows that match an existing lead (or an earlier row) by phone or name.
  const { data: ex } = { data: await fetchAll((a, b) => supabase.from("leads").select("name, phone").order("id").range(a, b)) };
  const names = new Set((ex ?? []).map((e) => nameKey(e.name))), phones = new Set((ex ?? []).map((e) => phoneKey(e.phone)).filter((p) => p.length >= 8));
  const fresh = rows.filter((r) => {
    const n = nameKey(r.name), p = phoneKey(r.phone);
    if (names.has(n) || (p.length >= 8 && phones.has(p))) return false;
    names.add(n); if (p.length >= 8) phones.add(p);
    return true;
  });
  if (!fresh.length) back("/diaxeirisi/leads/neo", "Όλες οι γραμμές υπάρχουν ήδη στο CRM.");
  const { error } = await supabase.from("leads").insert(fresh);
  if (error) back("/diaxeirisi/leads/neo", "Η εισαγωγή απέτυχε. Έλεγξε τη μορφή των γραμμών.");
  revalidatePath("/diaxeirisi/leads");
  redirect(`/diaxeirisi/leads?vw=lista&ok=${fresh.length}${rows.length > fresh.length ? `_${rows.length - fresh.length}` : ""}`);
}

export async function updateLead(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  const row = fields(f);
  if (!row.name) back(`/diaxeirisi/leads/${id}?edit=1`, "Συμπλήρωσε το όνομα της επιχείρησης.");
  const supabase = await createClient();
  const { data: cur } = await supabase.from("leads").select("stage").eq("id", id).single();
  if (cur && isOpen(cur.stage) && cur.stage !== "new" && !row.next_at) back(`/diaxeirisi/leads/${id}?edit=1`, NO_NEXT);
  await supabase.from("leads").update(row).eq("id", id);
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(`/diaxeirisi/leads/${id}?ok=saved`);
}

export async function setStage(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  const stage = s(f, "stage", 20);
  if (!STAGE_KEYS.includes(stage)) return;
  const code = s(f, "lost_code", 20);
  if (stage === "lost" && !(code in LOST_L)) back(`/diaxeirisi/leads/${id}?xathike=1#lost`, "Διάλεξε τον λόγο που χάθηκε.");
  const detail = s(f, "lost_reason", 300);
  const supabase = await createClient();
  const upd: Record<string, unknown> = { stage };
  if (stage === "lost") {
    const days = Number(s(f, "recontact", 4));
    Object.assign(upd, { lost_code: code, lost_reason: detail ? `${LOST_L[code]}: ${detail}` : LOST_L[code],
      next_action: days > 0 ? "Επανεπικοινωνία" : null, next_at: days > 0 ? addDays(today(), days) : null });
  }
  let plan: { title: string; price: number; discount_pct: number; starts_on: string } | null = null;
  if (stage === "paying") {
    // yearly subscription: the plan becomes the first subscription item; it renews a year after it starts (or on the date given)
    const title = s(f, "plan", 80) || "Pro", price = Number(s(f, "price").replace(",", ".")), disc = Number(s(f, "discount_pct", 8).replace(",", "."));
    const starts = ymd(s(f, "starts_on")) ?? today();
    upd.plan = title;
    upd.renews_at = ymd(s(f, "renews_at")) ?? `${Number(starts.slice(0, 4)) + 1}${starts.slice(4)}`;
    plan = { title, price: Number.isFinite(price) && price >= 0 ? Math.round(price * 100) / 100 : PLAN_PRICE, discount_pct: Number.isFinite(disc) && disc > 0 ? Math.min(100, disc) : 0, starts_on: starts };
  }
  await supabase.from("leads").update(upd).eq("id", id);
  if (plan) {
    const { data: live } = await supabase.from("subscription_items").select("id").eq("lead_id", id).eq("kind", "plan").is("ended_on", null).limit(1);
    if (live?.length) await supabase.from("subscription_items").update(plan).eq("id", live[0].id);
    else {
      await supabase.from("subscription_items").insert({ lead_id: id, kind: "plan", ...plan });
      // the first year is owed from the start date (split it into instalments or mark it paid on the lead page)
      const first = Math.round(plan.price * (1 - plan.discount_pct / 100) * 100) / 100;
      if (first > 0) await supabase.from("payments").insert({ lead_id: id, title: `Συνδρομή ${plan.title} · 1ος χρόνος`, amount: first, due_on: plan.starts_on });
    }
  }
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(`/diaxeirisi/leads/${id}?ok=stage${plan ? "#pay" : ""}`);
}

// Log a contact (call, message, meeting, note) and optionally set the next action. The first contact moves "Νέο" to "Επαφή".
export async function logContact(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  const kind = s(f, "kind", 20);
  if (!KINDS.some(([k]) => k === kind)) return;
  const body = orNull(s(f, "body", 2000));
  const supabase = await createClient();
  const upd: Record<string, unknown> = {};
  if (f.has("next_action")) { upd.next_action = orNull(s(f, "next_action", 200)); upd.next_at = ymd(s(f, "next_at")); }
  const { data: l } = await supabase.from("leads").select("stage").eq("id", id).single();
  if (l && isOpen(l.stage) && f.has("next_at") && !upd.next_at) back(`/diaxeirisi/leads/${id}#log`, NO_NEXT);
  await supabase.from("lead_events").insert({ lead_id: id, kind, body });
  if ((l?.stage === "new" || l?.stage === "attempt") && kind !== "note") upd.stage = "contacted";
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
    const { count: used } = await supabase.from("activities").select("id", { count: "exact", head: true }).eq("business_id", biz);
    const ix = ["new", "attempt", "contacted", "lost"].includes(l?.stage ?? "") ? (b?.status === "active" && used ? "active" : "signed") : null;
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

/** Existing leads with the same phone (last 10 digits) or the same / containing name. */
async function duplicates(name: string, phone: string | null, exclude?: string, instagram?: string | null) {
  const n = nameKey(name), p = phoneKey(phone), igs = socialHandles(instagram, "instagram").map((h) => h.toLowerCase()).filter((h) => h.length >= 2);
  if (n.length < 3 && p.length < 8 && !igs.length) return [];
  const supabase = await createClient();
  const { data } = { data: await fetchAll((a, b) => supabase.from("leads").select("id, name, area, phone, stage, instagram").order("id").range(a, b)) };
  return (data ?? []).filter((d) => d.id !== exclude && ((igs.length && socialHandles(d.instagram, "instagram").some((h) => igs.includes(h.toLowerCase()))) || (p.length >= 8 && phoneKey(d.phone) === p)
    || (n.length >= 3 && (nameKey(d.name) === n || (n.length >= 6 && nameKey(d.name).includes(n)) || (nameKey(d.name).length >= 6 && n.includes(nameKey(d.name))))))).slice(0, 5)
    .map(({ id, name, area, stage }) => ({ id, name, area, stage }));
}

/** Live duplicate check while typing a new lead. */
export async function findDuplicates(name: string, phone: string, instagram = "") {
  await requireRole("admin");
  return duplicates(String(name).slice(0, 160), String(phone).slice(0, 30), undefined, String(instagram).slice(0, 200));
}

/** Pipeline board: move a lead to another open stage (not lost, not paying: those need details). */
export async function moveStage(id: string, stage: string) {
  await requireRole("admin");
  if (!/^[0-9a-f-]{36}$/.test(id) || !isOpen(stage) || !STAGE_KEYS.includes(stage)) return false;
  const supabase = await createClient();
  const { error } = await supabase.from("leads").update({ stage }).eq("id", id);
  revalidatePath("/diaxeirisi/leads", "layout");
  return !error;
}

/** "Σήμερα": one-tap outcomes. noanswer logs a call and retries the next working day; tomorrow / week only postpone. */
export async function quickOutcome(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40), o = s(f, "o", 20), now = today();
  const supabase = await createClient();
  const { data: l } = await supabase.from("leads").select("stage, next_action").eq("id", id).single();
  if (!l) return;
  if (o === "noanswer") {
    await supabase.from("lead_events").insert({ lead_id: id, kind: "call", body: "Δεν απάντησε." });
    await supabase.from("leads").update({ next_at: nextWorkday(now), next_action: !l.next_action || l.next_action === "Πρώτη επαφή" ? "Τηλέφωνο ξανά" : l.next_action, ...(l.stage === "new" ? { stage: "attempt" } : {}) }).eq("id", id);
  } else if (o === "tomorrow" || o === "week") {
    await supabase.from("leads").update({ next_at: o === "week" ? addDays(now, 7) : nextWorkday(now) }).eq("id", id);
  } else if (o === "done" || o === "archive") {
    // «Έγινε»: logged as a contact of its type; «Αρχειοθέτηση»: dropped without doing it. Both clear the step.
    const what = l.next_action || "Επικοινωνία";
    await supabase.from("lead_events").insert(o === "done"
      ? { lead_id: id, kind: actKind(actType(what)), body: `Έγινε: ${what}.` }
      : { lead_id: id, kind: "system", body: `Αρχειοθετήθηκε το βήμα «${what}».` });
    await supabase.from("leads").update({ next_at: null, next_action: null, ...(o === "done" && (l.stage === "new" || l.stage === "attempt") ? { stage: "contacted" } : {}) }).eq("id", id);
  } else return;
  revalidatePath("/diaxeirisi/leads", "layout");
  const w = s(f, "w", 10);
  redirect(s(f, "back", 10) === "lead" ? `/diaxeirisi/leads/${id}?ok=${o}` : `/diaxeirisi/leads?v=simera${w ? `&w=${w}` : ""}&ok=${o}`);
}

/** Set the next action of a lead from the lists (for leads that have none). */
export async function setNext(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40), next_at = ymd(s(f, "next_at")), next_action = orNull(s(f, "next_action", 200));
  if (!next_at) back("/diaxeirisi/leads?v=simera", NO_NEXT);
  const supabase = await createClient();
  await supabase.from("leads").update({ next_at, next_action: next_action ?? "Επικοινωνία" }).eq("id", id);
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect("/diaxeirisi/leads?v=simera&ok=next");
}

/** «Δεν χρειάζεται» επόμενο βήμα (owner 31/12/2026: e.g. frequent chats on Instagram): stores the reason, notes it. */
export async function skipNext(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40), reason = s(f, "reason", 120) || "Δεν χρειάζεται";
  const back2 = s(f, "back", 200);
  const supabase = await createClient();
  await supabase.from("leads").update({ next_at: null, next_action: null, next_skip: reason }).eq("id", id);
  await supabase.from("lead_events").insert({ lead_id: id, kind: "system", body: `Χωρίς επόμενο βήμα: «${reason}».` });
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(back2.startsWith("/diaxeirisi/leads") ? back2 : "/diaxeirisi/leads?v=simera&ok=next");
}

/** Archive the next step of a lead without doing it (owner, 30/12/2026): clears it and notes it in the timeline. */
export async function archiveNext(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  const supabase = await createClient();
  const { data: l } = await supabase.from("leads").select("next_action, next_at").eq("id", id).maybeSingle();
  if (!l) back("/diaxeirisi/leads", "Δεν βρέθηκε το lead.");
  if (l!.next_action || l!.next_at) {
    await supabase.from("leads").update({ next_at: null, next_action: null }).eq("id", id);
    await supabase.from("lead_events").insert({ lead_id: id, kind: "system", body: `Αρχειοθετήθηκε το βήμα «${l!.next_action || "Επικοινωνία"}»${l!.next_at ? ` (${l!.next_at.split("-").reverse().join("/")})` : ""}.` });
  }
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(`/diaxeirisi/leads/${id}?ok=archived`);
}

export type ImportRow = { name: string; type?: string; area?: string; address?: string; phone?: string; email?: string; website?: string; contact_name?: string; notes?: string };

/** Which rows of a file already exist in the CRM (or earlier in the same file), by phone or name. */
export async function checkImport(keys: { n: string; p: string }[]) {
  await requireRole("admin");
  const supabase = await createClient();
  const { data } = { data: await fetchAll((a, b) => supabase.from("leads").select("name, phone").order("id").range(a, b)) };
  const names = new Set((data ?? []).map((e) => nameKey(e.name))), phones = new Set((data ?? []).map((e) => phoneKey(e.phone)).filter((p) => p.length >= 8));
  return keys.slice(0, 5000).map(({ n, p }) => {
    const nk = nameKey(n), pk = phoneKey(p);
    const dup = (!!nk && names.has(nk)) || (pk.length >= 8 && phones.has(pk));
    if (nk) names.add(nk); if (pk.length >= 8) phones.add(pk);
    return dup;
  });
}

/** Import mapped rows from an Excel/CSV file: skips duplicates, sets source/platforms for all and spreads first contacts over working days. */
export async function importFile(p: { rows: ImportRow[]; source: string; platforms: string[]; platforms_other: string; next_action: string; start: string; perDay: number }) {
  await requireRole("admin");
  const cut = (v: unknown, n: number) => { const t = String(v ?? "").trim().slice(0, n); return t || null; };
  const source = SOURCES.includes(p.source) ? p.source : null;
  const platforms = [...new Set((p.platforms ?? []).filter((k) => k in PLATFORM_L))];
  const platforms_other = platforms.includes("other") ? cut(p.platforms_other, 160) : null;
  const start = /^\d{4}-\d{2}-\d{2}$/.test(p.start) && p.start >= today() ? p.start : today();
  const perDay = Math.min(200, Math.max(1, Math.round(Number(p.perDay) || 15)));
  const rows = (p.rows ?? []).slice(0, 5000).map((r) => ({
    name: cut(r.name, 160), type: cut(r.type, 80), area: cut(r.area, 80), address: cut(r.address, 300), phone: cut(r.phone, 30),
    email: cut(r.email, 160)?.toLowerCase() ?? null, website: cut(r.website, 300), contact_name: cut(r.contact_name, 120), notes: cut(r.notes, 4000),
  })).filter((r) => r.name).map((r) => ({ ...r, profile: leadProfile(r) }));
  const dup = await checkImport(rows.map((r) => ({ n: r.name!, p: r.phone ?? "" })));
  const fresh = rows.filter((_, i) => !dup[i]);
  if (!fresh.length) return { ok: false, error: "Όλες οι γραμμές υπάρχουν ήδη στο CRM ή δεν έχουν όνομα." };
  const dates = spreadDates(fresh.length, start, perDay);
  const next_action = cut(p.next_action, 200) ?? "Πρώτη επαφή";
  const supabase = await createClient();
  for (let i = 0; i < fresh.length; i += 500) {
    const chunk = fresh.slice(i, i + 500).map((r, j) => ({ ...r, source, platforms, platforms_other, heat: "cold", next_action, next_at: dates[i + j] }));
    const { error } = await supabase.from("leads").insert(chunk);
    if (error) return { ok: false, error: `Η εισαγωγή σταμάτησε στη γραμμή ${i + 1}: ${error.message}`, added: i };
  }
  revalidatePath("/diaxeirisi/leads", "layout");
  return { ok: true, added: fresh.length, skipped: rows.length - fresh.length + ((p.rows ?? []).length - rows.length), last: dates[dates.length - 1] };
}

/** Cold / normal / hot, from the board card or the lead page. */
export async function setHeat(id: string, heat: string) {
  await requireRole("admin");
  if (!(heat in HEAT_L)) return false;
  const supabase = await createClient();
  const { error } = await supabase.from("leads").update({ heat }).eq("id", id);
  revalidatePath("/diaxeirisi/leads", "layout");
  return !error;
}

/** Pipeline «Λίστα»: give the next N untouched leads a first contact today (hot first, then grouped by area). */
export async function startBatch(f: FormData) {
  await requireRole("admin");
  const n = Math.min(50, Math.max(1, Math.round(Number(s(f, "n", 3)) || 10)));
  const supabase = await createClient();
  const { data } = { data: await fetchAll((a, b) => supabase.from("leads").select("id, heat, area, name").eq("stage", "new").is("next_at", null).order("id").range(a, b)) };
  const rank: Record<string, number> = { hot: 0, normal: 1, cold: 2 };
  const ids = (data ?? []).sort((a, b) => rank[a.heat] - rank[b.heat] || (a.area ?? "~").localeCompare(b.area ?? "~", "el") || a.name.localeCompare(b.name, "el")).slice(0, n).map((r) => r.id);
  if (ids.length) await supabase.from("leads").update({ next_action: "Πρώτη επαφή", next_at: today() }).in("id", ids);
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(`/diaxeirisi/leads?v=simera&ok=batch_${ids.length}`);
}

/** «Ενημέρωση από Brevo»: opened → Κανονικό, clicked → Ζεστό, unsubscribed → do not contact. */
export async function syncBrevo(f?: FormData) {
  await requireRole("admin");
  const supabase = await createClient();
  const cid = Number(f?.get("campaign")) || undefined;
  const r = await syncLeadsFromBrevo(supabase, cid);
  revalidatePath("/diaxeirisi/leads", "layout");
  if (r.error) back("/diaxeirisi/leads", `Το Brevo δεν απάντησε: ${r.error}`);
  redirect(`/diaxeirisi/leads?c=${encodeURIComponent(r.campaign ?? "")}&ok=brevo_${r.checked}_${r.opened}_${r.clicked}_${r.warmed}_${r.hot}_${r.unsub}_${r.bounced}`);
}

/** Campaign picker of «Συγχρονισμός Brevo». */
export async function brevoCampaigns() {
  await requireRole("admin");
  return listSentCampaigns();
}

/** Apply the suggested interest (admin_heat_suggestions, migration 144) from a form. */
export async function applyHeat(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40), heat = s(f, "heat", 10), to = s(f, "back", 200) || `/diaxeirisi/leads/${id}`;
  if (!(heat in HEAT_L)) back(to, "Άγνωστη τιμή ενδιαφέροντος.");
  const supabase = await createClient();
  const { error } = await supabase.from("leads").update({ heat }).eq("id", id);
  if (error) back(to, "Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(to);
}

/** Merge a duplicate lead into the one kept (admin_merge_leads): history, deals and payments move, then the duplicate is deleted. */
export async function mergeLeads(f: FormData) {
  await requireRole("admin");
  const keep = s(f, "keep", 40), drop = s(f, "drop", 40), to = s(f, "back", 200) || "/diaxeirisi/leads/dipla";
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_merge_leads", { p_keep: keep, p_drop: drop });
  if (error) back(to, error.message || "Δεν έγινε η ένωση.");
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(`${to}${to.includes("?") ? "&" : "?"}ok=merged`);
}

/** «Δεν είναι διπλό»: hide this pair from the duplicates list for good. */
export async function ignoreDup(f: FormData) {
  await requireRole("admin");
  const a = s(f, "a", 40), b = s(f, "b", 40), to = s(f, "back", 200) || "/diaxeirisi/leads/dipla";
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_lead_dup_ignore", { p_a: a, p_b: b });
  if (error) back(to, "Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(to);
}
