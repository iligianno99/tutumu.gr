"use server";
import { fetchAll } from "@/lib/fetchAll";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { areaKey } from "@/lib/leads";
import { areaShape, geocodeArea, sleep } from "@/lib/areaGeo";

/** One round of map work within `budget` ms (OpenStreetMap allows 1 request a second): coordinates for areas not on the map yet,
 * then boundaries for areas that have none. Returns what it did and how many are still left. */
async function geoRound(budget: number) {
  const until = Date.now() + budget;
  const supabase = await createClient();
  const [{ data: ls }, { data: geo }] = await Promise.all([
    fetchAll((a, b) => supabase.from("leads").select("area, address").not("area", "is", null).order("id").range(a, b)).then((data) => ({ data })),
    fetchAll((a, b) => supabase.from("area_geo").select("key, name, lat, lon, shape_at").order("key").range(a, b)).then((data) => ({ data })),
  ]);
  const known = new Set(geo.map((g) => g.key));
  const todo = new Map<string, { name: string; attica: number; n: number }>();
  for (const l of ls) {
    const k = areaKey(l.area);
    if (!k || known.has(k)) continue;
    const t = todo.get(k) ?? { name: String(l.area).trim(), attica: 0, n: 0 };
    t.n++; if (/\b1\d{2}\s?\d{2}\b/.test(l.address ?? "")) t.attica++;
    todo.set(k, t);
  }
  const shapeTodo = geo.filter((g) => !g.shape_at && g.lat !== null && g.lon !== null);
  let found = 0, done = 0, shapes = 0, failed = false;
  for (const t of [...todo.values()].sort((a, b) => b.n - a.n)) {
    if (Date.now() > until - 8000) break;
    try {
      const g = await geocodeArea(t.name, t.attica * 2 >= t.n && t.attica > 0);
      const sh = g.lat !== null && g.lon !== null ? await areaShape(g.lat, g.lon, t.name) : { shape: null, shape_name: null };
      await supabase.from("area_geo").upsert({ ...g, ...sh, looked_at: new Date().toISOString(), shape_at: new Date().toISOString() });
      done++; if (g.lat !== null) found++;
    } catch { failed = true; break; }
    await sleep(1100);
  }
  for (const g of failed ? [] : shapeTodo) {
    if (Date.now() > until - 6000) break;
    try { const sh = await areaShape(g.lat!, g.lon!, g.name); await supabase.from("area_geo").update({ ...sh, shape_at: new Date().toISOString() }).eq("key", g.key); shapes++; } catch { failed = true; break; }
  }
  return { found, done, shapes, failed, left: todo.size - done + shapeTodo.length - shapes };
}

/** «Βρες τες» without JavaScript: one round, then back to the map. */
export async function locateAreas(f: FormData) {
  await requireRole("admin");
  const back = String(f.get("back") ?? "/diaxeirisi/leads?vw=xartis");
  const r = await geoRound(45000);
  redirect(`${back}${back.includes("?") ? "&" : "?"}ok=geo_${r.found}_${r.done - r.found}`);
}

/** «Βρες τες» from the map's button: called again and again by `GeoFill` until nothing is left. */
export async function geoBatch() {
  await requireRole("admin");
  return geoRound(45000);
}
