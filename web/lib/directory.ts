import "server-only";
import { createClient } from "@/lib/supabase/server";
import { slugify, typeBySlug, validArea, type Business } from "@/lib/biz";
export { validArea } from "@/lib/biz";
import type { CardBiz } from "@/components/BizCard";

const COLS = "id, slug, name, types, brands, description, area, address, logo_path, cover_path, color, open_days, open_time, close_time, week_hours, closed_dates, rating, review_count";

// Active businesses for the directory, filtered. Fuller pages come first.
export async function listBusinesses(f: { type?: string; area?: string; brand?: string; q?: string } = {}) {
  const supabase = await createClient();
  let query = supabase.from("businesses").select(COLS).eq("status", "active");
  const t = f.type ? typeBySlug(f.type) : undefined;
  if (t) query = query.contains("types", [t.name]);
  const { data } = await query.limit(500);
  let list = (data ?? []) as (CardBiz & Pick<Business, "closed_dates">)[];
  for (const b of list) if (b.area && !validArea(b.area)) b.area = ""; // an email or phone typed as the area is never shown
  if (f.area) list = list.filter((b) => slugify(b.area) === f.area);
  if (f.brand) list = list.filter((b) => !b.brands.length || b.brands.some((x) => slugify(x) === f.brand));
  if (f.q && list.length) {
    // Search also the services each business lists (owner 31/12/2026: «service» found nothing although a shop offers «Τακτικό Service»).
    const ids = list.map((b) => b.id), d0 = new Date().toISOString().slice(0, 10);
    const [{ data: sv }, { data: pr }] = await Promise.all([
      supabase.from("services").select("business_id, name").in("business_id", ids),
      supabase.from("promotions").select("business_id, title, description").in("business_id", ids).gte("valid_until", d0),
    ]);
    const names = new Map<string, string>();
    const add = (id: string, t: string) => names.set(id, `${names.get(id) ?? ""} ${t}`);
    for (const r of (sv ?? []) as { business_id: string; name: string }[]) add(r.business_id, r.name);
    for (const r of (pr ?? []) as { business_id: string; title: string; description: string }[]) add(r.business_id, `${r.title} ${r.description ?? ""}`);
    const terms = searchTerms(f.q);
    list = list.filter((b) => {
      const hay = norm(`${b.name} ${b.description} ${b.area} ${b.address} ${b.types.join(" ")} ${b.brands.join(" ")} ${names.get(b.id) ?? ""}`);
      return terms.every((alts) => alts.some((a) => hay.includes(a)));
    });
  }
  // Complete pages first, then well-rated ones with several reviews.
  const rank = (b: CardBiz) => (b.cover_path ? 2 : 0) + (b.logo_path ? 1 : 0) + (b.description.length > 40 ? 1 : 0)
    + (b.review_count ? Number(b.rating) * Math.min(b.review_count, 10) / 10 : 0);
  return list.sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name, "el"));
}

// Areas that have at least one active business (optionally of a type), for filters and SEO pages.
/** A type/area page is indexed (and in the sitemap) only from this many businesses; with fewer it is thin. */
export const AREA_MIN = 2;

export async function listAreas(typeSlug?: string) {
  const list = await listBusinesses({ type: typeSlug });
  const m = new Map<string, { slug: string; name: string; n: number }>();
  for (const b of list) {
    if (!validArea(b.area ?? "")) continue; // never list an email or phone typed as an area
    const slug = slugify(b.area);
    if (!slug) continue;
    const cur = m.get(slug) ?? { slug, name: b.area, n: 0 };
    cur.n++; m.set(slug, cur);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "el"));
}

// Same meaning, other spelling: Greek and Latin, everyday words. Each group matches any of its stems.
const SYN: string[][] = [
  ["service", "σερβις", "σερβισ", "συντηρησ"], ["λαδ", "oil"], ["ελαστικ", "λαστιχ", "τροχ", "tyre", "tire", "ζαντ"],
  ["μπαταρ", "battery"], ["φρεν", "brake", "τακακ"], ["κλιματισ", "aircondition", "a/c", "ψυκτικ"], ["πλυσ", "πλυντ", "wash"],
  ["γυαλισ", "polish", "κερωμ"], ["detailing", "ντιτειλ"], ["φανοποι", "βαφ", "λαμαρ"], ["ηλεκτρολογ", "ηλεκτρικ", "μιζα", "δυναμ"],
  ["διαγνωσ", "diagnos", "obd"], ["ιμαντ", "χρονισμ", "timing"], ["φαναρ", "headlight"], ["τζαμ", "παρμπριζ", "κρυσταλ"],
];
// Search words → alternatives: each word must match one (plural/case endings dropped, so «λάδια» finds «λαδιών»).
export function searchTerms(q: string): string[][] {
  return norm(q).split(/[\s,.;·]+/).filter((w) => w.length >= 2).map((w) => {
    const stem = w.length > 4 && /[α-ω]/.test(w) ? w.replace(/(ων|ες|ος|ου|ης|ας|ια|ιο|α|ο|η|ι|ε|υ|ς)$/, "") : w;
    const syn = SYN.find((g) => g.some((x) => stem.startsWith(x) || (stem.length >= 3 && x.startsWith(stem))));
    return [...new Set([stem, ...(syn ?? [])])];
  });
}

// Lower case, no accents: for search that ignores τόνους.
export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

// Areas businesses already use (for the «Περιοχή» suggestions); works signed out too.
export async function getAreas(): Promise<string[]> {
  const { data } = await (await createClient()).rpc("business_areas");
  return ((data ?? []) as { name: string }[]).map((a) => a.name.trim()).filter(Boolean);
}

