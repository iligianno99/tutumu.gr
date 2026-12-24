"use server";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { areaKey } from "@/lib/leads";
import { areaShape, geocodeArea, sleep } from "@/lib/areaGeo";

/** Finds coordinates for lead areas that are not on the map yet (up to 20 a click, 1 a second). */
export async function locateAreas(f: FormData) {
  await requireRole("admin");
  const back = String(f.get("back") ?? "/diaxeirisi/leads?vw=xartis");
  const supabase = await createClient();
  const [{ data: ls }, { data: geo }] = await Promise.all([
    supabase.from("leads").select("area, address").not("area", "is", null).limit(5000),
    supabase.from("area_geo").select("key, lat, lon, shape_at"),
  ]);
  const known = new Set((geo ?? []).map((g) => g.key));
  const todo = new Map<string, { name: string; attica: number; n: number }>();
  for (const l of ls ?? []) {
    const k = areaKey(l.area);
    if (!k || known.has(k)) continue;
    const t = todo.get(k) ?? { name: String(l.area).trim(), attica: 0, n: 0 };
    t.n++; if (/\b1\d{2}\s?\d{2}\b/.test(l.address ?? "")) t.attica++;
    todo.set(k, t);
  }
  let found = 0, done = 0;
  for (const t of [...todo.values()].sort((a, b) => b.n - a.n).slice(0, 20)) {
    try {
      const g = await geocodeArea(t.name, t.attica * 2 >= t.n && t.attica > 0);
      const sh = g.lat !== null && g.lon !== null ? await areaShape(g.lat, g.lon) : { shape: null, shape_name: null };
      await supabase.from("area_geo").upsert({ ...g, ...sh, looked_at: new Date().toISOString(), shape_at: new Date().toISOString() });
      done++; if (g.lat !== null) found++;
    } catch { break; }
    await sleep(1100);
  }
  // Areas found earlier without a boundary: fill up to 10 more in the same click.
  let left = 10;
  for (const g of geo ?? []) {
    if (!left || g.shape_at || g.lat === null || g.lon === null) continue;
    try { const sh = await areaShape(g.lat, g.lon); await supabase.from("area_geo").update({ ...sh, shape_at: new Date().toISOString() }).eq("key", g.key); left--; } catch { break; }
  }
  redirect(`${back}${back.includes("?") ? "&" : "?"}ok=geo_${found}_${done - found}`);
}
