import type { IconName } from "@/components/Icon";

// Payments and instalments per customer (migration 90). Each row is one amount due on a date; `paid_on` is set by the
// admin or, later, by Stripe (method `stripe`, `stripe_ref`), which the admin cannot undo. A renewal won and a one-off
// upsell won create their payment in the database (deal_payment); «Πελάτης» creates the first year's (setStage).
export type Payment = {
  id: string; lead_id: string; deal_id: string | null; title: string; amount: number; due_on: string; paid_on: string | null;
  method: string | null; note: string | null; stripe_ref: string | null; part: number | null; parts: number | null; created_at: string;
};
export const PAY_COLS = "id, lead_id, deal_id, title, amount, due_on, paid_on, method, note, stripe_ref, part, parts, created_at";
export const METHODS: [string, string, IconName][] = [
  ["bank", "Τράπεζα", "store"], ["card", "Κάρτα", "receipt"], ["cash", "Μετρητά", "euro"], ["stripe", "Stripe", "bolt"], ["other", "Άλλο", "tag"],
];
export const METHOD_L: Record<string, string> = Object.fromEntries(METHODS.map(([k, l]) => [k, l]));
export const MANUAL = METHODS.filter(([k]) => k !== "stripe");
export const payState = (p: Pick<Payment, "paid_on" | "due_on">, today: string) => (p.paid_on ? "paid" : p.due_on < today ? "late" : p.due_on === today ? "today" : "open");
export const PAY_STATE: Record<string, string> = { paid: "Πληρώθηκε", late: "Καθυστερεί", today: "Σήμερα", open: "Ανοιχτή" };
export const payName = (p: Pick<Payment, "title" | "part" | "parts">) => `${p.title}${p.part && p.parts ? ` · δόση ${p.part}/${p.parts}` : ""}`;

/** Adds months to YYYY-MM-DD, keeping the day where the month has it (31/01 + 1 → 28/02). */
export function addMonths(ymd: string, n: number) {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
/** Splits an amount into `n` instalments in cents (the first ones take the remainder), due every `every` months from `first`. */
export function instalments(amount: number, n: number, first: string, every: number) {
  const cents = Math.round(amount * 100), base = Math.floor(cents / n), rest = cents - base * n;
  return Array.from({ length: n }, (_, i) => ({ part: i + 1, parts: n, amount: (base + (i < rest ? 1 : 0)) / 100, due_on: addMonths(first, i * every) }));
}
export function payTotals(ps: Pick<Payment, "amount" | "paid_on" | "due_on">[], today: string) {
  const sum = (xs: typeof ps) => Math.round(xs.reduce((a, p) => a + Number(p.amount), 0) * 100) / 100;
  return { paid: sum(ps.filter((p) => p.paid_on)), open: sum(ps.filter((p) => !p.paid_on)), late: sum(ps.filter((p) => !p.paid_on && p.due_on < today)) };
}
