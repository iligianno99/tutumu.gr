import type { IconName } from "@/components/Icon";

// CRM pipelines after the sale (migration 86). Sales lives on `leads` (lib/leads.ts, until «Πελάτης»);
// Renewal and Upselling are `deals` rows tied to a lead. The deal_stage trigger writes the timeline and,
// when a deal closes, updates the lead (renewal won: next renews_at and mrr; renewal lost: lead «Χάθηκε»;
// monthly upsell won: mrr and plan). Keep the stage keys in step with the check `deals_stage`.
export type Pipe = "sales" | "renewal" | "upsell";
export const PIPES: [Pipe, string, IconName, string][] = [
  ["sales", "Sales", "kanban", "Μέχρι να γίνει πελάτης"],
  ["renewal", "Ανανεώσεις", "redo", "Πελάτες που λήγει η συνδρομή τους"],
  ["upsell", "Upselling", "spark", "Πρόσθετα και αναβαθμίσεις σε επιχειρήσεις που ήδη χρησιμοποιούν το Tutumu"],
];

export type DealStage = { k: string; l: string; d: string; icon: IconName };
export const DEAL_STAGES: Record<"renewal" | "upsell", DealStage[]> = {
  renewal: [
    { k: "upcoming", l: "Προς ανανέωση", d: "Λήγει σε 45 μέρες ή λιγότερο (ανοίγει αυτόματα)", icon: "clock" },
    { k: "contacted", l: "Επικοινωνία", d: "Μιλήσαμε για την ανανέωση", icon: "chat" },
    { k: "offer", l: "Πρόταση", d: "Στάλθηκε τιμή ή προσφορά", icon: "receipt" },
    { k: "won", l: "Ανανεώθηκε", d: "Πλήρωσε την επόμενη περίοδο", icon: "check" },
  ],
  upsell: [
    { k: "idea", l: "Ευκαιρία", d: "Θα του ταίριαζε κάτι ακόμα", icon: "spark" },
    { k: "contacted", l: "Επικοινωνία", d: "Του το είπαμε", icon: "chat" },
    { k: "offer", l: "Πρόταση", d: "Στάλθηκε τιμή ή δοκιμή", icon: "receipt" },
    { k: "won", l: "Κερδήθηκε", d: "Το αγόρασε", icon: "check" },
  ],
};
export const DEAL_LOST: Record<"renewal" | "upsell", string> = { renewal: "Δεν ανανέωσε", upsell: "Χάθηκε" };
export const dealStageL = (p: "renewal" | "upsell", k: string) => (k === "lost" ? DEAL_LOST[p] : DEAL_STAGES[p].find((s) => s.k === k)?.l ?? k);
export const isDealOpen = (k: string) => !["won", "lost"].includes(k);
export const DEAL_LOST_REASONS: [string, string][] = [
  ["price", "Τιμή / κόστος"], ["not_using", "Δεν το χρησιμοποιεί αρκετά"], ["other_tool", "Πήγε σε άλλο πρόγραμμα"],
  ["closed", "Έκλεισε η επιχείρηση"], ["no_reply", "Δεν απαντά"], ["other", "Άλλο"],
];
export const DEAL_LOST_L: Record<string, string> = Object.fromEntries(DEAL_LOST_REASONS);

/** What we upsell, with list prices from Project management → Τιμολόγηση (keep in step with lib/revenue.ts). */
export const DEAL_PRODUCTS: { k: string; l: string; amount: number; monthly: boolean }[] = [
  { k: "pro_year", l: "Pro ετήσιο (από μηνιαίο)", amount: 190, monthly: false },
  { k: "deposit", l: "Προκαταβολή στο ραντεβού", amount: 3, monthly: true },
  { k: "messages", l: "Πακέτο 100 μηνυμάτων", amount: 6, monthly: false },
  { k: "user", l: "Επιπλέον χρήστης", amount: 7, monthly: true },
  { k: "featured", l: "«Προτεινόμενη» στην περιοχή", amount: 19, monthly: true },
  { k: "brand_msg", l: "Μήνυμα σε οδηγούς της μάρκας", amount: 24, monthly: false },
  { k: "other", l: "Άλλο", amount: 0, monthly: true },
];
export const PRODUCT_L: Record<string, string> = Object.fromEntries(DEAL_PRODUCTS.map((p) => [p.k, p.l]));

export type Deal = {
  id: string; lead_id: string; pipeline: "renewal" | "upsell"; stage: string; product: string | null; title: string | null;
  amount: number | null; monthly: boolean; due_at: string | null; next_action: string | null; next_at: string | null;
  lost_code: string | null; lost_reason: string | null; notes: string | null; created_at: string; stage_changed_at: string; closed_at: string | null;
};
export const DEAL_COLS = "id, lead_id, pipeline, stage, product, title, amount, monthly, due_at, next_action, next_at, lost_code, lost_reason, notes, created_at, stage_changed_at, closed_at";
export const dealName = (d: Pick<Deal, "title" | "product">) => d.title || (d.product ? PRODUCT_L[d.product] : "") || "Ευκαιρία";
export const eur = (n: number) => n.toLocaleString("el-GR", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 });
export const dealAmount = (d: Pick<Deal, "amount" | "monthly">) => (d.amount ? `${eur(Number(d.amount))}${d.monthly ? "/μήνα" : ""}` : "");

// Customer health (admin_business_health(), migration 86).
export type Health = {
  business_id: string; name: string; slug: string; status: string; created_at: string; is_test: boolean;
  lead_id: string | null; lead_stage: string | null; score: number; level: "good" | "warn" | "risk"; reasons: string[];
  last_seen: string | null; days_30: number; work_30: number; customers: number; open_late: number;
};
export const HEALTH: Record<Health["level"], { l: string; icon: IconName }> = {
  good: { l: "Καλή", icon: "check" }, warn: { l: "Προσοχή", icon: "alert" }, risk: { l: "Κίνδυνος", icon: "flame" },
};
/** The first thing to do about a business, from its weakest point. */
export function healthAction(h: Pick<Health, "reasons" | "open_late" | "last_seen" | "work_30" | "customers" | "status">): string {
  if (h.status === "pending") return "Έγκρινε τη σελίδα ή ζήτα τα στοιχεία που λείπουν";
  if (h.open_late) return "Πάρε τηλέφωνο: έχει αιτήματα ραντεβού που περιμένουν";
  if (!h.last_seen) return "Πάρε τηλέφωνο: γράφτηκε αλλά δεν μπήκε ποτέ";
  if (!h.customers) return "Βοήθησέ τον να περάσει τους πρώτους πελάτες";
  if (!h.work_30) return "Δείξε του πώς γράφει εργασίες και ραντεβού";
  if (h.reasons.some((r) => r.startsWith("Λείπουν"))) return "Συμπληρώστε μαζί τη σελίδα";
  if (h.reasons.length) return "Επικοινωνία για να δούμε πώς πάει";
  return "Πρότεινε κάτι ακόμα (upselling)";
}
