import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Directory from "@/components/Directory";
import { listAreas, listBusinesses } from "@/lib/directory";
import { typeBySlug } from "@/lib/biz";
import { crumbs, ldJson } from "@/lib/site";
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
    description: `${d.a.n === 1 ? "1 επιχείρηση" : `${d.a.n} επιχειρήσεις`} (${d.t.plural.toLowerCase()}) στο ${d.a.name}, με τιμές υπηρεσιών, ωράριο, φωτογραφίες και τηλέφωνο.`,
    alternates: { canonical: `/epixeiriseis/${slug}/${area}` },
  };
}

export default async function Page({ params }: P) {
  const { slug, area } = await params;
  const d = await load(slug, area);
  if (!d) notFound();
  return (
    <main className="wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(crumbs([["Αρχική", "/"], ["Επιχειρήσεις", "/epixeiriseis"], [d.t.plural, `/epixeiriseis/${slug}`], [`${d.t.plural} ${d.a.name}`, `/epixeiriseis/${slug}/${area}`]]))} />
      <Directory list={d.list} areas={d.areas} f={{ type: slug, area }} title={`${d.t.plural} ${d.a.name}`} />
      <p className="meta"><Link href={`/epixeiriseis/${slug}`}>Όλα: {d.t.plural}</Link></p>
    </main>
  );
}
