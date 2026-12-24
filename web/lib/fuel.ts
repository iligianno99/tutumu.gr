// Fuel log helpers (table fuel_logs, migration 102). Client-safe.
export type Fuel = { id: string; car_id: string; filled_on: string; km: number; cost: number; liters: number | null; full_tank: boolean };

export type FuelStats = {
  per100: number | null;   // average litres per 100 km, from full fill to full fill (all fills in between need litres)
  perKm: number | null;    // money per km over the logged distance
  perLiter: number | null; // average price per litre
  month: number; year: number; count: number; distance: number;
};

export function fuelStats(rows: Fuel[], today: string): FuelStats {
  const r = [...rows].sort((a, b) => a.km - b.km || a.filled_on.localeCompare(b.filled_on));
  let lit = 0, dist = 0, last: number | null = null, segLit = 0, segOk = true;
  for (let i = 0; i < r.length; i++) {
    const f = r[i];
    if (last !== null) { segLit += f.liters ?? 0; if (f.liters == null) segOk = false; }
    if (f.full_tank) {
      if (last !== null && segOk && f.km > r[last].km) { lit += segLit; dist += f.km - r[last].km; }
      last = i; segLit = 0; segOk = true;
    }
  }
  const span = r.length > 1 ? r[r.length - 1].km - r[0].km : 0;
  const costAfterFirst = r.slice(1).reduce((s, f) => s + Number(f.cost), 0);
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
