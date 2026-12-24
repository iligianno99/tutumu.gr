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

/** Boundary (simplified GeoJSON) of the administrative area around a point: OpenStreetMap reverse lookup, coordinates only.
 * Tries the finest level first (zoom 14 → 10), e.g. «Δημοτική Ενότητα Αργυρούπολης» rather than the whole municipality. */
export async function areaShape(lat: number, lon: number) {
  for (const z of [14, 13, 12, 10]) {
    const u = `https://nominatim.openstreetmap.org/reverse?format=json&zoom=${z}&accept-language=el&polygon_geojson=1&polygon_threshold=0.0008&lat=${lat}&lon=${lon}`;
    const r = await fetch(u, { headers: { "User-Agent": "Tutumu-CRM/1.0 (+https://tutumu.gr)" }, cache: "no-store" });
    if (!r.ok) throw new Error(`reverse ${r.status}`);
    const h = (await r.json()) as { name?: string; geojson?: { type: string } };
    await sleep(1100);
    if (h.geojson && (h.geojson.type === "Polygon" || h.geojson.type === "MultiPolygon")) {
      // A whole regional unit, or anything over ~25×25 km, would paint far more than the town: keep the circle only.
      if (/^(Περιφερειακή|Μητροπολιτική) Ενότητα/.test(h.name ?? "") || bboxArea(h.geojson as unknown as Geo) > 0.06) break;
      return { shape: h.geojson, shape_name: h.name ?? null };
    }
  }
  return { shape: null, shape_name: null };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
