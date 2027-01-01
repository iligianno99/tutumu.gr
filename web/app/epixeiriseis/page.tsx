import type { Metadata } from "next";
import Directory from "@/components/Directory";
import { listAreas, listBusinesses } from "@/lib/directory";
import { typeBySlug } from "@/lib/biz";
import { itemList, ldJson } from "@/lib/site";
import "../(app)/garage.css";
import "./dir.css";

type SP = { q?: string; typos?: string; perioxi?: string; marka?: string };

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  const filtered = !!(sp.q || sp.typos || sp.perioxi || sp.marka);
  return {
    title: "Συνεργεία και επιχειρήσεις αυτοκινήτου",
    description: "Βρες συνεργείο, ηλεκτρολογείο, ελαστικά, φανοποιείο, πλυντήριο ή detailing στην περιοχή σου, με τιμές, ωράριο και φωτογραφίες.",
    alternates: { canonical: "/epixeiriseis" },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const f = { q: sp.q?.slice(0, 80), type: typeBySlug(sp.typos ?? "") ? sp.typos : undefined, area: sp.perioxi?.slice(0, 60), brand: sp.marka?.slice(0, 40) };
  const [list, areas] = await Promise.all([listBusinesses(f), listAreas()]);
  const filtered = !!(f.q || f.type || f.area || f.brand);
  return <main className="wrap">{filtered ? null : <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(itemList("Επιχειρήσεις αυτοκινήτου στο Tutumu", list))} />}<Directory list={list} areas={areas} f={f} title="Επιχειρήσεις αυτοκινήτου" intro="Συνεργεία, ελαστικά, ηλεκτρολογεία, φανοποιεία, πλυντήρια, ηχοσυστήματα, detailing και ενοικιάσεις αυτοκινήτων κοντά σου, με τιμές και ωράριο." /></main>;
}
