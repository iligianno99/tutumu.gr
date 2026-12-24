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

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
