import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Directory from "@/components/Directory";
import { AREA_MIN, listAreas, listBusinesses } from "@/lib/directory";
import { typeBySlug } from "@/lib/biz";
import { crumbs, itemList, ldJson } from "@/lib/site";
import "../../../(app)/garage.css";
import "../../dir.css";

type P = { params: Promise<{ slug: string; area: string }> };

// A type in an area, e.g. /epixeiriseis/synergeio/chalandri. Exists only where there is an active business.
async function load(slug: string, area: string) {
  const t = typeBySlug(slug);
  if (!t) return null;
  const areas = await listAreas(slug);
  const a = areas.find((x) => x.slug === area);
  if (!a) return null;
  return { t, a, areas, list: await listBusinesses({ type: slug, area }) };
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug, area } = await params;
  const d = await load(slug, area);
  if (!d) return { title: "Δεν βρέθηκε" };
  return {
    title: `${d.t.plural} ${d.a.name}: τιμές και ωράριο`,
    // No article before the area name: «στο/στην/στα» depends on the place, so it is left out.
    description: `${d.t.plural} περιοχή ${d.a.name}: ${d.a.n === 1 ? "1 επιχείρηση" : `${d.a.n} επιχειρήσεις`} με τιμές υπηρεσιών, ωράριο, φωτογραφίες, τηλέφωνο και ραντεβού online.`,
    alternates: { canonical: `/epixeiriseis/${slug}/${area}` },
    // Thin with fewer than AREA_MIN businesses: kept for visitors, out of the index until the area grows.
    robots: d.a.n < AREA_MIN ? { index: false, follow: true } : undefined,
  };
}

export default async function Page({ params }: P) {
  const { slug, area } = await params;
  const d = await load(slug, area);
  if (!d) notFound();
  return (
    <main className="wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(crumbs([["Αρχική", "/"], ["Επιχειρήσεις", "/epixeiriseis"], [d.t.plural, `/epixeiriseis/${slug}`], [`${d.t.plural} ${d.a.name}`, `/epixeiriseis/${slug}/${area}`]]))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(itemList(`${d.t.plural} ${d.a.name}`, d.list))} />
      <Directory list={d.list} areas={d.areas} f={{ type: slug, area }} title={`${d.t.plural} ${d.a.name}`}
        intro={`${d.t.plural} στην περιοχή ${d.a.name} με τις τιμές των υπηρεσιών τους, ωράριο, φωτογραφίες και κριτικές από πελάτες που έκαναν πραγματικά εργασία. Κλείνεις ραντεβού online ή καλείς με ένα πάτημα.`} />
      <p className="meta"><Link href={`/epixeiriseis/${slug}`}>Όλα: {d.t.plural}</Link></p>
    </main>
  );
}
