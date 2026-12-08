import { SITE } from "@/lib/site";
import { intl } from "@/lib/biz";

// Sales leads (admin). Stages in order; "lost" sits outside the line.
export const STAGES = [
  { k: "new", l: "Νέο", d: "Δεν έχουμε μιλήσει ακόμα" },
  { k: "contacted", l: "Επαφή", d: "Μιλήσαμε ή στείλαμε μήνυμα" },
  { k: "demo", l: "Παρουσίαση", d: "Είδε την εφαρμογή" },
  { k: "signed", l: "Εγγράφηκε", d: "Έκανε λογαριασμό (αυτόματα με τον σύνδεσμο)" },
  { k: "active", l: "Ενεργή", d: "Εγκρίθηκε η σελίδα (αυτόματα)" },
  { k: "paying", l: "Πληρώνει", d: "Πελάτης με συνδρομή" },
] as const;
export const LOST = { k: "lost", l: "Χάθηκε", d: "Δεν ενδιαφέρεται" } as const;
export type Stage = (typeof STAGES)[number]["k"] | "lost";
export const STAGE_L: Record<string, string> = Object.fromEntries([...STAGES, LOST].map((s) => [s.k, s.l]));
export const stageIx = (s: string) => STAGES.findIndex((x) => x.k === s);

export const CONSENT: Record<string, string> = { cold: "Κρύο: μόνο προσωπική επαφή", customer: "Υπάρχων πελάτης", optin: "Έδωσε άδεια για μηνύματα" };
export const KINDS: [string, string][] = [["call", "Κλήση"], ["email", "Email"], ["viber", "Viber"], ["whatsapp", "WhatsApp"], ["sms", "SMS"], ["meeting", "Συνάντηση"], ["note", "Σημείωση"]];
export const KIND_L: Record<string, string> = { ...Object.fromEntries(KINDS), stage: "Στάδιο", system: "Σύστημα" };
export const SOURCES = ["Google Maps", "Σύσταση", "Επίσκεψη", "Τηλέφωνο", "Facebook/Instagram", "Εκδήλωση", "Άλλο"];

export type Lead = {
  id: string; name: string; type: string | null; area: string | null; address: string | null; contact_name: string | null;
  phone: string | null; email: string | null; website: string | null; source: string | null;
  consent: string; consent_note: string | null; do_not_contact: boolean; stage: Stage; lost_reason: string | null;
  next_action: string | null; next_at: string | null; notes: string | null; plan: string | null; mrr: number | null;
  business_id: string | null; token: string; created_at: string; stage_changed_at: string;
  contacted_at: string | null; signed_at: string | null; active_at: string | null; paying_at: string | null; lost_at: string | null;
};
export const LEAD_COLS = "id, name, type, area, address, contact_name, phone, email, website, source, consent, consent_note, do_not_contact, stage, lost_reason, next_action, next_at, notes, plan, mrr, business_id, token, created_at, stage_changed_at, contacted_at, signed_at, active_at, paying_at, lost_at";

export const leadLink = (token: string) => `${SITE}/eggrafi/epixeirisi?lead=${token}`;
export const pitch = (l: Pick<Lead, "contact_name" | "name" | "token">) =>
  `Καλησπέρα${l.contact_name ? ` ${l.contact_name.split(" ")[0]}` : ""}! Είμαι από το Tutumu, την εφαρμογή για οδηγούς και επιχειρήσεις αυτοκινήτου. ` +
  `Φτιάξαμε δωρεάν σελίδα για επιχειρήσεις σαν τη ${l.name}: εμφανίζεστε στους οδηγούς της περιοχής, κλείνουν ραντεβού online και γράφουν κριτικές μόνο πραγματικοί πελάτες. ` +
  `Εγγραφή σε 2 λεπτά: ${leadLink(l.token)}`;

/** Contact links for a lead: tel, Viber, WhatsApp, SMS, email (prefilled with the pitch). */
export function contactLinks(l: Lead) {
  const m = l.phone ? intl(l.phone) : "";
  const text = encodeURIComponent(pitch(l));
  return {
    call: m ? `tel:+${m}` : "",
    viber: m ? `viber://chat?number=%2B${m}` : "",
    whatsapp: m ? `https://wa.me/${m}?text=${text}` : "",
    sms: m ? `sms:+${m}?&body=${text}` : "",
    email: l.email ? `mailto:${l.email}?subject=${encodeURIComponent(`Δωρεάν σελίδα για ${l.name} στο Tutumu`)}&body=${text}` : "",
  };
}

/** Conversion counts for a set of leads: reached each stage at any time (lost leads keep the stages they reached). */
export function conversions(rows: Pick<Lead, "contacted_at" | "signed_at" | "active_at" | "paying_at" | "lost_at" | "mrr" | "stage">[]) {
  const n = rows.length;
  const contacted = rows.filter((r) => r.contacted_at).length;
  const signed = rows.filter((r) => r.signed_at).length;
  const active = rows.filter((r) => r.active_at).length;
  const paying = rows.filter((r) => r.paying_at && r.stage === "paying").length;
  const lost = rows.filter((r) => r.stage === "lost").length;
  const mrr = rows.filter((r) => r.stage === "paying").reduce((a, r) => a + Number(r.mrr ?? 0), 0);
  return { n, contacted, signed, active, paying, lost, mrr };
}
