import type { Metadata } from "next";
import Link from "next/link";
import Icon from "@/components/Icon";
import { GUIDES } from "@/lib/guides";
import { crumbs, ldJson } from "@/lib/site";
import "./chrisima.css";

export const metadata: Metadata = {
  title: "Χρήσιμα για οδηγούς",
  description: "Οδηγοί για τον οδηγό στην Ελλάδα: τέλη κυκλοφορίας, προθεσμίες και ό,τι χρειάζεται να ξέρεις για το αυτοκίνητό σου.",
  alternates: { canonical: "/chrisima" },
};

export default function Page() {
  return (
    <main className="wrap gd">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(crumbs([["Tutumu", "/"], ["Χρήσιμα", "/chrisima"]]))} />
      <h1>Χρήσιμα για οδηγούς</h1>
      <p className="gd-lead">Ό,τι χρειάζεται να ξέρεις για το αυτοκίνητό σου, απλά και ενημερωμένα.</p>
      <div className="gd-list">
        {GUIDES.map((g) => (
          <Link key={g.slug} className="gd-card" href={`/chrisima/${g.slug}`}>
            <span className="gd-ic"><Icon n={g.icon} s={22} /></span>
            <div><h2>{g.title}</h2><p>{g.desc}</p></div>
          </Link>
        ))}
      </div>
    </main>
  );
}
