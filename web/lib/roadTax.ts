// Road tax (τέλη κυκλοφορίας) for private cars, from the published tables (NEDC CO₂ from 1/11/2010, WLTP from 2021).
// The amount on the myCAR notice is the one that counts; this is an estimate.

// Cars first registered up to 31/10/2010: by engine size and registration year. [max cc, ≤2000, 2001-2005, 2006-2010]
export const CC_TABLE: [number, number, number, number][] = [
  [300, 22, 22, 22], [785, 55, 55, 55], [1071, 120, 120, 120], [1357, 135, 135, 135],
  [1548, 225, 240, 255], [1738, 250, 265, 280], [1928, 280, 300, 320], [2357, 615, 630, 690],
  [3000, 820, 840, 920], [4000, 1025, 1050, 1150], [Infinity, 1230, 1260, 1380],
];
// 1/11/2010 - 31/12/2020, CO₂ NEDC: € per gram, applied to every gram. [max g/km, €/g]
export const NEDC: [number, number][] = [[90, 0], [100, 0.9], [120, 0.98], [140, 1.2], [160, 1.85], [180, 2.45], [200, 2.78], [250, 3.05], [Infinity, 3.72]];
// From 1/1/2021, CO₂ WLTP.
export const WLTP: [number, number][] = [[122, 0], [139, 0.64], [166, 0.7], [208, 0.85], [224, 1.87], [240, 2.2], [260, 2.5], [280, 2.7], [Infinity, 2.85]];

export type Period = "old" | "nedc" | "wltp";
export type Fuel = "ice" | "hybrid" | "ev";
export type Input = { period: Period; fuel: Fuel; year?: number; cc?: number; co2?: number };
export type Result = { amount: number; how: string } | null;

const band = (t: [number, number][], g: number) => t.find(([max]) => g <= max)![1];
const eur = (n: number) => n.toLocaleString("el-GR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " €";

export function roadTax(i: Input): Result {
  if (i.fuel === "ev") return { amount: 0, how: "Τα ηλεκτρικά (και τα υδρογόνου) δεν πληρώνουν τέλη κυκλοφορίας." };
  if (i.period === "old") {
    if (!i.cc || !i.year) return null;
    const row = CC_TABLE.find(([max]) => i.cc! <= max)!;
    const base = row[i.year <= 2000 ? 1 : i.year <= 2005 ? 2 : 3];
    if (i.fuel === "hybrid") {
      if (i.cc <= 1548) return { amount: 0, how: "Υβριδικό έως 1.548 cc, ταξινομημένο έως 31/10/2010: απαλλάσσεται." };
      return { amount: Math.round(base * 0.6 * 100) / 100, how: `Υβριδικό: 60% του ${eur(base)} της κλίμακας για ${i.cc.toLocaleString("el-GR")} cc.` };
    }
    return { amount: base, how: `Κλίμακα κυβισμού για ${i.cc.toLocaleString("el-GR")} cc, ταξινόμηση ${i.year}.` };
  }
  if (i.co2 == null || Number.isNaN(i.co2)) return null;
  const rate = band(i.period === "nedc" ? NEDC : WLTP, i.co2);
  const amount = Math.round(rate * i.co2 * 100) / 100;
  return { amount, how: rate ? `${i.co2} g/km × ${rate.toLocaleString("el-GR")} € ανά γραμμάριο (${i.period === "nedc" ? "NEDC" : "WLTP"}).` : `Έως ${i.period === "nedc" ? 90 : 122} g/km CO₂ δεν πληρώνεις τέλη.` };
}

export { eur };
