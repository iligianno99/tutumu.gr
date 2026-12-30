// Fuel log helpers (table fuel_logs, migration 102). Client-safe.
export type Fuel = { id: string; car_id: string; filled_on: string; km: number; cost: number; liters: number | null; full_tank: boolean };

export type FuelStats = {
  per100: number | null;   // average litres per 100 km, from full fill to full fill (all fills in between need litres)
  perKm: number | null;    // money per km over the logged distance
  perLiter: number | null; // average price per litre
  month: number; year: number; count: number; distance: number;
};

export function fuelStats(rows: Fuel[], today: string): FuelStats {
  // In date order: a fill whose km is not above the one before (a typo, or a deleted fill in between) is left out of
  // consumption and cost per km, so one wrong number never shows a made-up figure.
  const r = [...rows].sort((a, b) => a.filled_on.localeCompare(b.filled_on) || a.km - b.km);
  let lit = 0, dist = 0, last: number | null = null, segLit = 0, segOk = true;
  for (let i = 0; i < r.length; i++) {
    const f = r[i];
    if (last !== null) { segLit += f.liters ?? 0; if (f.liters == null) segOk = false; }
    if (f.full_tank) {
      if (last !== null && segOk && f.km > r[last].km) { lit += segLit; dist += f.km - r[last].km; }
      last = i; segLit = 0; segOk = true;
    }
  }
  let span = 0, costAfterFirst = 0;
  for (let i = 1; i < r.length; i++) {
    const d = r[i].km - r[i - 1].km;
    if (d > 0) { span += d; costAfterFirst += Number(r[i].cost); }
  }
  const withL = r.filter((f) => f.liters && f.cost > 0);
  const sumL = withL.reduce((s, f) => s + Number(f.liters), 0);
  const ym = today.slice(0, 7), y = today.slice(0, 4);
  return {
    per100: dist > 0 && lit > 0 ? (lit / dist) * 100 : null,
    perKm: span > 0 ? costAfterFirst / span : null,
    perLiter: sumL > 0 ? withL.reduce((s, f) => s + Number(f.cost), 0) / sumL : null,
    month: r.filter((f) => f.filled_on.startsWith(ym)).reduce((s, f) => s + Number(f.cost), 0),
    year: r.filter((f) => f.filled_on.startsWith(y)).reduce((s, f) => s + Number(f.cost), 0),
    count: r.length, distance: span,
  };
}

export const num = (n: number, d = 1) => new Intl.NumberFormat("el-GR", { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);

/** Wording for the log by the car's fuel: an electric car logs charges in kWh (stored in `fuel_logs.liters`),
 *  every other car (plug-in hybrids too) logs fill-ups in litres. */
export type Energy = {
  ev: boolean; title: string; tile: string; icon: "fuel" | "bolt"; add: string; one: string; many: string; done: string;
  unit: string; u: string; full: string; fullHint: string; fullShort: string; per100: string; needFull: string;
};
export function energy(fuel: string | null | undefined): Energy {
  return fuel === "Ηλεκτρικό"
    ? { ev: true, title: "Φορτίσεις", tile: "Φόρτισα", icon: "bolt", add: "Νέα φόρτιση", one: "φόρτιση", many: "φορτίσεις", done: "Η φόρτιση καταγράφηκε.",
        unit: "kWh", u: "kWh", full: "Φόρτισα ως το όριό μου", fullHint: "Το ίδιο ποσοστό κάθε φορά (π.χ. 80% ή 100%). Χρειάζεται για να βγει πόσο καταναλώνει.",
        fullShort: "ως το όριο", per100: "καταναλώνει στα 100 km", needFull: "κατανάλωση: μετά από 2 φορτίσεις ως το όριο" }
    : { ev: false, title: "Καύσιμα", tile: "Έβαλα καύσιμα", icon: "fuel", add: "Έβαλα καύσιμα", one: "φορά", many: "φορές", done: "Καταγράφηκε.",
        unit: "λίτρα", u: "λ.", full: "Γέμισα το ντεπόζιτο", fullHint: "Με γεμάτο ντεπόζιτο βγαίνει πόσο καίει.",
        fullShort: "γεμάτο ντεπόζιτο", per100: "καίει στα 100 km", needFull: "καίει: μετά από 2 γεμάτα ντεπόζιτα" };
}
