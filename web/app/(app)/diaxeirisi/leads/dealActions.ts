"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { DEAL_LOST_L, DEAL_PRODUCTS, DEAL_STAGES, PRODUCT_L, SUB_COLS, renewalLines, type SubItem } from "@/lib/deals";
import { addDays } from "@/lib/bookings";
import { today } from "@/lib/cars";

// Renewal and Upselling deals (migration 86). Effects on the lead when a deal closes live in the deal_stage trigger.
const s = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const ymd = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const uuid = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const num = (v: string) => { const n = Number(v.replace(",", ".")); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
const pct = (v: string) => { const n = Number(v.replace(",", ".").replace("%", "")); return Number.isFinite(n) && n > 0 ? Math.min(100, Math.round(n * 100) / 100) : 0; };
/** Pricing fields shared by create and edit: period, discount and (yearly upsell) what it costs until the next renewal. */
const pricing = (f: FormData, pipeline: "renewal" | "upsell", fallback: "year" | "once") => {
  const period = pipeline === "renewal" ? "year" : f.get("period") === "once" ? "once" : f.get("period") === "year" ? "year" : fallback;
  const until = s(f, "until", 10);
  const custom = s(f, "prorata").replace(",", "."), cn = Number(custom);
  return {
    period, discount_pct: pct(s(f, "discount_pct", 8)),
    gift_to_renewal: pipeline === "upsell" && period === "year" && until === "gift",
    prorata: pipeline === "upsell" && period === "year" && until === "custom" && custom !== "" && Number.isFinite(cn) && cn >= 0 ? Math.round(cn * 100) / 100 : null,
  };
};
const pipeOf = (v: string) => (v === "renewal" ? "renewal" : "upsell") as "renewal" | "upsell";
const stagesOf = (p: "renewal" | "upsell") => [...DEAL_STAGES[p].map((x) => x.k), "lost"];
const NO_NEXT = "Κάθε ανοιχτή ευκαιρία χρειάζεται επόμενη ενέργεια με ημερομηνία.";
const back = (path: string, msg: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);
const done = (leadId: string, ok: string, from: string) => {
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(from === "board-renewal" ? `/diaxeirisi/leads?pipe=renewal&ok=${ok}` : from === "board-upsell" ? `/diaxeirisi/leads?pipe=upsell&ok=${ok}`
    : from === "simera" ? `/diaxeirisi/leads?v=simera&ok=${ok}` : from.startsWith("simera-") ? `/diaxeirisi/leads?v=simera&w=${from.slice(7)}&ok=${ok}` : from === "ygeia" ? `/diaxeirisi/leads?v=ygeia&ok=${ok}` : `/diaxeirisi/leads/${leadId}?ok=${ok}#deals`);
};

/** New deal from the lead page (upsell or a manual renewal). */
export async function createDeal(f: FormData) {
  await requireRole("admin");
  const lead_id = s(f, "lead_id", 40), pipeline = pipeOf(s(f, "pipeline", 10));
  if (!uuid(lead_id)) return;
  const product = pipeline === "upsell" ? s(f, "product", 20) : "";
  const p = DEAL_PRODUCTS.find((x) => x.k === product);
  if (pipeline === "upsell" && !p) back(`/diaxeirisi/leads/${lead_id}?neadeal=upsell#deals`, "Διάλεξε τι θα του προτείνεις.");
  const next_at = ymd(s(f, "next_at"));
  if (!next_at) back(`/diaxeirisi/leads/${lead_id}?neadeal=${pipeline}#deals`, NO_NEXT);
  const supabase = await createClient();
  const [{ data: lead }, { data: items }] = await Promise.all([
    supabase.from("leads").select("plan, renews_at").eq("id", lead_id).single(),
    supabase.from("subscription_items").select(SUB_COLS).eq("lead_id", lead_id),
  ]);
  const renewal = renewalLines((items ?? []) as SubItem[]).total;
  const { error } = await supabase.from("deals").insert({
    lead_id, pipeline, stage: pipeline === "renewal" ? "upcoming" : "idea",
    product: product || null, title: s(f, "title", 120) || (p && p.k !== "other" ? p.l : null) || (pipeline === "renewal" ? lead?.plan ?? "Συνδρομή" : null),
    amount: pipeline === "renewal" ? num(s(f, "amount")) ?? (renewal || null) : num(s(f, "amount")) ?? (p?.amount || null),
    ...pricing(f, pipeline, p?.period ?? "year"),
    due_at: ymd(s(f, "due_at")) ?? (pipeline === "renewal" ? lead?.renews_at ?? null : null),
    next_action: s(f, "next_action", 200) || (pipeline === "renewal" ? "Επικοινωνία για ανανέωση" : "Πρόταση"), next_at,
    notes: s(f, "notes", 1000) || null,
  });
  if (error) back(`/diaxeirisi/leads/${lead_id}?neadeal=${pipeline}#deals`, error.message.includes("deals_one_renewal") ? "Υπάρχει ήδη ανανέωση για αυτή την ημερομηνία." : "Δεν αποθηκεύτηκε.");
  done(lead_id, "deal_new", s(f, "from", 20));
}

/** Edit a deal (stage, amount, next step, notes). Lost needs a reason. */
export async function updateDeal(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  if (!uuid(id)) return;
  const supabase = await createClient();
  const { data: d } = await supabase.from("deals").select("lead_id, pipeline, stage").eq("id", id).single();
  if (!d) return;
  const stage = s(f, "stage", 20) || d.stage;
  if (!stagesOf(d.pipeline).includes(stage)) return;
  const path = `/diaxeirisi/leads/${d.lead_id}?deal=${id}#deals`;
  const code = s(f, "lost_code", 20);
  if (stage === "lost" && !(code in DEAL_LOST_L)) back(path, "Διάλεξε τον λόγο.");
  const open = !["won", "lost"].includes(stage);
  const next_at = ymd(s(f, "next_at"));
  if (open && !next_at) back(path, NO_NEXT);
  const detail = s(f, "lost_reason", 300);
  const upd: Record<string, unknown> = {
    stage, title: s(f, "title", 120) || null, amount: num(s(f, "amount")), ...pricing(f, d.pipeline, "year"),
    due_at: ymd(s(f, "due_at")), notes: s(f, "notes", 1000) || null,
    next_action: open ? s(f, "next_action", 200) || "Επικοινωνία" : null, next_at: open ? next_at : null,
    lost_code: stage === "lost" ? code : null, lost_reason: stage === "lost" ? (detail ? `${DEAL_LOST_L[code]}: ${detail}` : DEAL_LOST_L[code]) : null,
  };
  await supabase.from("deals").update(upd).eq("id", id);
  done(d.lead_id, stage === "won" ? "deal_won" : stage === "lost" ? "deal_lost" : "deal_saved", s(f, "from", 20));
}

/** Board: move an open deal to another open stage or to won (lost goes through the form, it needs a reason). */
export async function moveDeal(id: string, stage: string) {
  await requireRole("admin");
  if (!uuid(id) || stage === "lost") return false;
  const supabase = await createClient();
  const { data: d } = await supabase.from("deals").select("pipeline").eq("id", id).single();
  if (!d || !DEAL_STAGES[d.pipeline as "renewal" | "upsell"].some((x) => x.k === stage)) return false;
  const { error } = await supabase.from("deals").update({ stage }).eq("id", id);
  revalidatePath("/diaxeirisi/leads", "layout");
  return !error;
}

/** «Σήμερα»: postpone a deal's next step or log that we talked (moves the first stage on). */
export async function dealOutcome(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40), o = s(f, "o", 20), now = today();
  if (!uuid(id)) return;
  const supabase = await createClient();
  const { data: d } = await supabase.from("deals").select("lead_id, stage, pipeline, next_action").eq("id", id).single();
  if (!d) return;
  if (o === "tomorrow" || o === "week") await supabase.from("deals").update({ next_at: addDays(now, o === "week" ? 7 : 1) }).eq("id", id);
  else if (o === "done" || o === "archive") {
    const what = d.next_action || "Επικοινωνία", p = d.pipeline === "renewal" ? "Ανανέωση" : "Upselling";
    await supabase.from("lead_events").insert({ lead_id: d.lead_id, kind: o === "done" ? "note" : "system", body: o === "done" ? `${p}: έγινε «${what}».` : `${p}: αρχειοθετήθηκε το βήμα «${what}».` });
    await supabase.from("deals").update({ next_at: null, next_action: null }).eq("id", id);
  } else return;
  const w = s(f, "w", 10);
  done(d.lead_id, o, s(f, "from", 20) === "simera" && w ? `simera-${w}` : s(f, "from", 20));
}

/** Health view: give the lead of a business the suggested next action for today. */
export async function healthNext(f: FormData) {
  await requireRole("admin");
  const lead = s(f, "lead_id", 40);
  if (!uuid(lead)) return;
  const supabase = await createClient();
  await supabase.from("leads").update({ next_action: s(f, "next_action", 200) || "Επικοινωνία", next_at: today() }).eq("id", lead);
  await supabase.from("lead_events").insert({ lead_id: lead, kind: "system", body: `Υγεία πελάτη: ${s(f, "why", 300) || "χρειάζεται επικοινωνία"}` });
  done(lead, "health_next", "ygeia");
}

/** Health view: open an upsell opportunity for a healthy business. */
export async function healthUpsell(f: FormData) {
  await requireRole("admin");
  const lead_id = s(f, "lead_id", 40), product = s(f, "product", 20);
  const p = DEAL_PRODUCTS.find((x) => x.k === product);
  if (!uuid(lead_id) || !p) return;
  const supabase = await createClient();
  await supabase.from("deals").insert({ lead_id, pipeline: "upsell", stage: "idea", product, title: p.k === "other" ? null : PRODUCT_L[p.k], amount: p.amount || null, period: p.period, next_action: "Πρόταση", next_at: addDays(today(), 1) });
  done(lead_id, "deal_new", "ygeia");
}

