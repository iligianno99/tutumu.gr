import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { BIZ_TYPES, slugify } from "@/lib/biz";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://tutumugr.vercel.app";
export const revalidate = 3600;

// Public pages only: home, directory, types, type/area pages that have businesses, business pages.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient();
  const { data } = await supabase.from("businesses").select("slug, types, area, created_at").eq("status", "active");
  const biz = data ?? [];
  const pairs = new Set<string>();
  for (const b of biz) for (const t of b.types) { const ty = BIZ_TYPES.find((x) => x.name === t); const a = slugify(b.area); if (ty && a) pairs.add(`${ty.slug}/${a}`); }
  return [
    { url: SITE, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/epixeiriseis`, changeFrequency: "daily", priority: 0.9 },
    ...BIZ_TYPES.map((t) => ({ url: `${SITE}/epixeiriseis/${t.slug}`, changeFrequency: "daily" as const, priority: 0.8 })),
    ...[...pairs].map((p) => ({ url: `${SITE}/epixeiriseis/${p}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...biz.map((b) => ({ url: `${SITE}/epixeiriseis/${b.slug}`, lastModified: b.created_at, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
