"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { today } from "@/lib/cars";
import { MANUAL, instalments } from "@/lib/payments";

// Payments on the lead page (#pay): add (optionally in instalments), mark paid, undo, split, delete.
// Stripe rows (method stripe) are written by Stripe only and cannot be changed here.
const s = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const ymd = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const uuid = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const money = (v: string) => { const n = Number(v.replace(",", ".")); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
const manual = (v: string) => MANUAL.some(([k]) => k === v);
const int = (v: string, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
const back = (lead: string, q: string, msg: string): never => redirect(`/diaxeirisi/leads/${lead}?${q}&error=${encodeURIComponent(msg)}#pay`);
const done = (lead: string, ok: string, from = ""): never => {
  revalidatePath("/diaxeirisi/leads", "layout");
  redirect(from === "simera" ? `/diaxeirisi/leads?v=simera&ok=${ok}` : `/diaxeirisi/leads/${lead}?ok=${ok}#pay`);
};

/** New payment (or a schedule of instalments). Paid at once when a paid date is given. */
export async function addPayment(f: FormData) {
  await requireRole("admin");
  const lead_id = s(f, "lead_id", 40);
  if (!uuid(lead_id)) return;
  const amount = money(s(f, "amount", 12)), due = ymd(s(f, "due_on")) ?? today(), title = s(f, "title", 120) || "Πληρωμή";
  if (!amount) back(lead_id, "neapliromi=1", "Γράψε ποσό.");
  const parts = int(s(f, "parts", 2), 1, 24, 1), every = int(s(f, "every", 2), 1, 12, 1);
  const paid = ymd(s(f, "paid_on")), method = s(f, "method", 10);
  if (paid && parts > 1) back(lead_id, "neapliromi=1", "Μια πληρωμή σε δόσεις καταχωρείται ανοιχτή· σημείωσε κάθε δόση όταν πληρωθεί.");
  if (paid && !manual(method)) back(lead_id, "neapliromi=1", "Διάλεξε πώς πληρώθηκε.");
  const supabase = await createClient();
  const rows: Record<string, unknown>[] = parts > 1
    ? instalments(amount!, parts, due, every).map((x) => ({ lead_id, title, ...x }))
    : [{ lead_id, title, amount: amount!, due_on: due, paid_on: paid, method: paid ? method : null, note: s(f, "note", 300) || null }];
  const { error } = await supabase.from("payments").insert(rows);
  if (error) back(lead_id, "neapliromi=1", "Δεν αποθηκεύτηκε.");
  done(lead_id, "pay_new");
}

/** Mark a payment paid on a date, with how. */
export async function markPaid(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  if (!uuid(id)) return;
  const supabase = await createClient();
  const { data: p } = await supabase.from("payments").select("lead_id, method").eq("id", id).single();
  if (!p || p.method === "stripe") return;
  const method = s(f, "method", 10);
  if (!manual(method)) back(p.lead_id, `plirothike=${id}`, "Διάλεξε πώς πληρώθηκε.");
  await supabase.from("payments").update({ paid_on: ymd(s(f, "paid_on")) ?? today(), method, note: s(f, "note", 300) || null }).eq("id", id);
  done(p.lead_id, "pay_paid", s(f, "from", 10));
}

/** Undo a manual «paid» (a mistake). */
export async function unpay(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  if (!uuid(id)) return;
  const supabase = await createClient();
  const { data: p } = await supabase.from("payments").select("lead_id, method").eq("id", id).single();
  if (!p || p.method === "stripe") return;
  await supabase.from("payments").update({ paid_on: null, method: null }).eq("id", id);
  done(p.lead_id, "pay_undo");
}

/** Split an open payment into instalments (replaces it). */
export async function splitPayment(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  if (!uuid(id)) return;
  const supabase = await createClient();
  const { data: p } = await supabase.from("payments").select("lead_id, deal_id, title, amount, due_on, paid_on").eq("id", id).single();
  if (!p || p.paid_on) return;
  const parts = int(s(f, "parts", 2), 2, 24, 0);
  if (!parts) back(p.lead_id, `doseis=${id}`, "Διάλεξε από 2 έως 24 δόσεις.");
  const first = ymd(s(f, "first")) ?? p.due_on, every = int(s(f, "every", 2), 1, 12, 1);
  const { error } = await supabase.from("payments").insert(instalments(Number(p.amount), parts, first, every).map((x) => ({ lead_id: p.lead_id, deal_id: p.deal_id, title: p.title, ...x })));
  if (error) back(p.lead_id, `doseis=${id}`, "Δεν αποθηκεύτηκε.");
  await supabase.from("payments").delete().eq("id", id);
  done(p.lead_id, "pay_split");
}

/** Change an open payment's amount or date. */
export async function editPayment(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  if (!uuid(id)) return;
  const supabase = await createClient();
  const { data: p } = await supabase.from("payments").select("lead_id, paid_on").eq("id", id).single();
  if (!p || p.paid_on) return;
  const amount = money(s(f, "amount", 12)), due = ymd(s(f, "due_on"));
  if (!amount || !due) back(p.lead_id, `allagi=${id}`, "Γράψε ποσό και ημερομηνία.");
  await supabase.from("payments").update({ amount, due_on: due, title: s(f, "title", 120) || undefined, note: s(f, "note", 300) || null }).eq("id", id);
  done(p.lead_id, "pay_saved");
}

/** Delete an open payment (paid ones stay as the record). */
export async function deletePayment(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  if (!uuid(id)) return;
  const supabase = await createClient();
  const { data: p } = await supabase.from("payments").select("lead_id, paid_on").eq("id", id).single();
  if (!p || p.paid_on) return;
  await supabase.from("payments").delete().eq("id", id);
  done(p.lead_id, "pay_deleted");
}
