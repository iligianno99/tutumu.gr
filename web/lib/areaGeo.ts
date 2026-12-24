import "server-only";
import { areaKey } from "@/lib/leads";

// Coordinates of an area name from OpenStreetMap (Nominatim: at most 1 request a second, a named client).
// Only the place name is sent, never a business name or address.
const ATTICA = { s: 37.6, n: 38.35, w: 22.9, e: 24.2 };
type Hit = { lat: string; lon: string; importance?: number; class?: string };
const inAttica = (h: Hit) => +h.lat > ATTICA.s && +h.lat < ATTICA.n && +h.lon > ATTICA.w && +h.lon < ATTICA.e;

async function search(q: string): Promise<Hit[]> {
  const u = `https://nominatim.openstreetmap.org/search?format=json&limit=8&countrycodes=gr&accept-language=el&q=${encodeURIComponent(q)}`;
  const r = await fetch(u, { headers: { "User-Agent": "Tutumu-CRM/1.0 (+https://tutumu.gr)" }, cache: "no-store" });
  if (!r.ok) throw new Error(`geocode ${r.status}`);
  return ((await r.json()) as Hit[]).filter((h) => h.class === "place" || h.class === "boundary");
}

/** `attica`: the leads of this area have Attica postal codes (1xx xx), so a namesake elsewhere (Βάρη in Syros) is skipped. */
export async function geocodeArea(name: string, attica: boolean) {
  let hit: Hit | undefined;
  if (attica) hit = (await search(`${name}, Αττική`)).find(inAttica) ?? (await search(name)).find(inAttica);
  else hit = (await search(name))[0];
  return { key: areaKey(name), name, lat: hit ? +hit.lat : null, lon: hit ? +hit.lon : null };
}

type Geo = { type: string; coordinates: unknown };
function bboxArea(g: Geo) {
  const pts: number[][] = [];
  const walk = (c: unknown): void => { if (Array.isArray(c) && typeof c[0] === "number") pts.push(c as number[]); else if (Array.isArray(c)) c.forEach(walk); };
  walk(g.coordinates);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
}

// Words that say nothing about which place it is («Νέα Ιωνία» is matched by «ιωνι»).
const GENERIC = new Set(["νεα", "νεο", "νεοσ", "νεεσ", "ανω", "κατω", "αγιοσ", "αγια", "αγιοι", "αγ", "παλαιο", "παλαια", "μεγαλο", "μεγαλη", "μικρο", "λιμενασ", "παραλια", "πλατεια", "σκαλα"]);
const norm = (s: string) => areaKey(s).replace(/ς/g, "σ");
// Athens, Piraeus and Thessaloniki are split by neighbourhood in the CRM, so the city's own area is its centre («1η Κοινότητα»).
const SPLIT = new Set(["αθηνα", "πειραιασ", "θεσσαλονικη"]);
/** Does an OpenStreetMap boundary name belong to this area? The first telling word of the area, cut to its stem, must be in it
 * (Λαύριο → «Δημοτική Ενότητα Λαυρεωτικής», Μαρούσι → «Δήμος Αμαρουσίου»; Δάφνη ≠ «Δήμος Αγίου Δημητρίου», Σαλαμίνα ≠ «Κοινότητα Αμπελακίων»). */
export function shapeFits(area: string, shapeName: string) {
  const words = norm(area).split(" ").filter(Boolean);
  const w = words.find((x) => x.length >= 4 && !GENERIC.has(x)) ?? words.find((x) => !GENERIC.has(x)) ?? words[0] ?? "";
  const stem = w.slice(0, Math.max(3, Math.min(4, w.length - 1)));
  const sn = norm(shapeName);
  if (!stem || !sn.includes(stem)) return false;
  // A numbered community is only part of a city: fine for a neighbourhood-split city, otherwise look for the whole town.
  return !/^\d+η κοινοτητα/.test(sn) || SPLIT.has(norm(area));
}

/** Boundary (simplified GeoJSON) of the administrative area around a point that carries the area's name: OpenStreetMap reverse
 * lookup, coordinates only. Tries the finest level first (zoom 14 → 10), e.g. «Δημοτική Ενότητα Αργυρούπολης» rather than the
 * whole municipality; a level whose name is another place (or only part of the town) is skipped, and with no fitting level the
 * area keeps its circle. */
export async function areaShape(lat: number, lon: number, area: string) {
  for (const z of [14, 13, 12, 10]) {
    const u = `https://nominatim.openstreetmap.org/reverse?format=json&zoom=${z}&accept-language=el&polygon_geojson=1&polygon_threshold=0.0008&lat=${lat}&lon=${lon}`;
    const r = await fetch(u, { headers: { "User-Agent": "Tutumu-CRM/1.0 (+https://tutumu.gr)" }, cache: "no-store" });
    if (!r.ok) throw new Error(`reverse ${r.status}`);
    const h = (await r.json()) as { name?: string; geojson?: { type: string } };
    await sleep(1100);
    if (h.geojson && (h.geojson.type === "Polygon" || h.geojson.type === "MultiPolygon")) {
      // A whole regional unit, or anything over ~25×25 km, would paint far more than the town: keep the circle only.
      if (/^(Περιφερειακή|Μητροπολιτική) Ενότητα/.test(h.name ?? "") || bboxArea(h.geojson as unknown as Geo) > 0.06) break;
      if (shapeFits(area, h.name ?? "")) return { shape: h.geojson, shape_name: h.name ?? null };
    }
  }
  return { shape: null, shape_name: null };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
