import type { Metadata } from "next";
import { GUIDES, CATEGORIES, coverOf } from "@/lib/guides";
import { crumbs, ldJson, SITE } from "@/lib/site";
import { GuideCard } from "./parts";
import "./chrisima.css";

export const metadata: Metadata = {
  title: "Χρήσιμα για οδηγούς",
  description: "Οδηγοί για τον οδηγό στην Ελλάδα: τέλη κυκλοφορίας, ΚΤΕΟ, προθεσμίες, κόστη και συντήρηση, απλά και ενημερωμένα.",
  alternates: { canonical: "/chrisima" },
  openGraph: GUIDES[0] ? { images: [{ url: coverOf(GUIDES[0]), width: 1200, height: 630 }] } : undefined,
};

export default function Page() {
  const [top, ...rest] = GUIDES;
  const cats = CATEGORIES.filter((c) => rest.some((g) => g.category === c));
  const ld = [
    crumbs([["Tutumu", "/"], ["Χρήσιμα", "/chrisima"]]),
    { "@context": "https://schema.org", "@type": "ItemList", itemListElement: GUIDES.map((g, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/chrisima/${g.slug}`, name: g.title })) },
  ];
  return (
    <main className="wrap gd gd-idx">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(ld)} />
      <h1>Χρήσιμα για οδηγούς</h1>
      <p className="gd-lead">Προθεσμίες, κόστη και συντήρηση του αυτοκινήτου, απλά και ενημερωμένα. Νέος οδηγός κάθε Τετάρτη.</p>
      {top && <GuideCard g={top} big />}
      {cats.map((c) => (
        <section key={c} className="gd-sec">
          <h2>{c}</h2>
          <div className="gd-grid">{rest.filter((g) => g.category === c).map((g) => <GuideCard key={g.slug} g={g} />)}</div>
        </section>
      ))}
    </main>
  );
}
