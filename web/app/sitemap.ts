import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { BIZ_TYPES, slugify, validArea } from "@/lib/biz";

import { SITE } from "@/lib/site";
import { liveGuides } from "@/lib/guides";
import { AREA_MIN } from "@/lib/directory";
export const revalidate = 3600;

// Public pages only: home, guides, directory, types, type/area pages that have businesses, business pages.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient();
  const { data } = await supabase.from("businesses").select("slug, types, area, created_at").eq("status", "active");
  const biz = data ?? [];
  // Type/area pages only where the directory has them (valid area, never an email or phone) and with 2+ businesses:
  // pages with one business are noindex (thin), so they stay out of the sitemap too (same rule as AREA_MIN).
  const pairN = new Map<string, number>();
  for (const b of biz) for (const t of b.types) { const ty = BIZ_TYPES.find((x) => x.name === t); const a = validArea(b.area ?? "") ? slugify(b.area) : ""; if (ty && a) pairN.set(`${ty.slug}/${a}`, (pairN.get(`${ty.slug}/${a}`) ?? 0) + 1); }
  const pairs = [...pairN].filter(([, n]) => n >= AREA_MIN).map(([k]) => k);
  return [
    { url: SITE, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/epixeiriseis`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE}/chrisima`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE}/gia-epixeiriseis`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/aporrito`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/oroi`, changeFrequency: "yearly", priority: 0.2 },
    ...liveGuides().map((g) => ({ url: `${SITE}/chrisima/${g.slug}`, lastModified: g.updated, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...BIZ_TYPES.map((t) => ({ url: `${SITE}/epixeiriseis/${t.slug}`, changeFrequency: "daily" as const, priority: 0.8 })),
    ...pairs.map((p) => ({ url: `${SITE}/epixeiriseis/${p}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...biz.map((b) => ({ url: `${SITE}/epixeiriseis/${b.slug}`, lastModified: b.created_at, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
