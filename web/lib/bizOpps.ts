import type { IconName } from "@/components/Icon";
import type { Customer } from "@/lib/customers";
import { addDays } from "@/lib/bookings";

export type Opp = { icon: IconName; title: string; text: string; cta: [string, string]; more?: [string, string] };

/**
 * The one customer nudge on the business dashboard, matched to what the business does (owner 31/12/2026):
 * detailing and car wash: regulars who are due again; workshops: service or ΚΤΕΟ due; tyres: tyre check due;
 * everyone else: customers who haven't been back in 6 months. Always ends with a message or an offer.
 */
export function bizOpp(types: string[], list: Customer[], t: string): Opp | null {
  const has = (x: string) => types.includes(x);
  const n = (f: (c: Customer) => boolean) => list.filter(f).length;
  const pl = (k: number, one: string, many: string) => (k === 1 ? one : many);
  const offer: [string, string] = ["Στείλε προσφορά", "/epixeirisi/prosfores?nea=1"];
  if (has("Car detailing") || has("Πλυντήριο")) {
    const k = n((c) => !c.upcoming && !!c.last && c.last < addDays(t, -30));
    if (k) return { icon: "drop", title: k === 1 ? "1 πελάτης έχει 30+ μέρες να έρθει" : `${k} πελάτες έχουν 30+ μέρες να έρθουν`,
      text: "Είναι ώρα για το επόμενο πλύσιμο ή detailing. Μια προσφορά, π.χ. -10% αυτή την εβδομάδα, τους φέρνει πίσω.", cta: offer, more: ["Δες τους", "/epixeirisi/pelates?f=30meres"] };
    const r = n((c) => c.needs.includes("detailing"));
    if (r) return { icon: "star", title: `${r} ${pl(r, "τακτικός πελάτης", "τακτικοί πελάτες")} detailing`, text: "Κράτα τους κοντά σου: στείλε τους μια προσφορά για το επόμενο.", cta: offer, more: ["Δες τους", "/epixeirisi/pelates?f=detailing"] };
  }
  if (has("Ελαστικά")) {
    const k = n((c) => c.needs.includes("tyres"));
    if (k) return { icon: "tyre", title: `${k} ${pl(k, "πελάτης θέλει", "πελάτες θέλουν")} έλεγχο ελαστικών`, text: "Μέσα στον επόμενο μήνα. Στείλε μήνυμα ή προσφορά να κλείσουν ραντεβού σε σένα.", cta: ["Δες τους", "/epixeirisi/pelates?f=tyres"], more: offer };
  }
  if (has("Γενικό συνεργείο") || has("Ηλεκτρολογείο")) {
    const k = n((c) => c.needs.includes("service")), q = n((c) => c.needs.includes("kteo"));
    if (k) return { icon: "wrench", title: `${k} ${pl(k, "πελάτης θέλει", "πελάτες θέλουν")} service`, text: "Μέσα στον επόμενο μήνα. Στείλε τους μήνυμα να κλείσουν ραντεβού πριν πάνε αλλού.", cta: ["Δες τους", "/epixeirisi/pelates?f=service"], more: offer };
    if (q) return { icon: "badge", title: `${q} ${pl(q, "πελάτης θέλει", "πελάτες θέλουν")} ΚΤΕΟ`, text: "Μέσα στον επόμενο μήνα. Πρότεινε προέλεγχο πριν το ΚΤΕΟ.", cta: ["Δες τους", "/epixeirisi/pelates?f=kteo"], more: offer };
  }
  const k = n((c) => !c.upcoming && !!c.last && c.last < addDays(t, -182));
  if (k) return { icon: "history", title: `${k} ${pl(k, "πελάτης", "πελάτες")} χωρίς επίσκεψη 6+ μήνες`, text: "Μια προσφορά τους θυμίζει ότι είσαι εδώ.", cta: offer, more: ["Δες τους", "/epixeirisi/pelates?f=anenergoi"] };
  return { icon: "percent", title: "Φέρε πελάτες με μια προσφορά", text: "Οι προσφορές φαίνονται στη σελίδα σου και στέλνονται σε οδηγούς που δέχονται προσφορές.", cta: ["Φτιάξε προσφορά", "/epixeirisi/prosfores?nea=1"] };
}
