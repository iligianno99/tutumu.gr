import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { liveGuides, CATEGORIES, UPCOMING, coverOf } from "@/lib/guides";
import { crumbs, ldJson, SITE } from "@/lib/site";
import { getProfile } from "@/lib/auth";
import { fmtDate } from "@/lib/cars";
import Icon, { type IconName } from "@/components/Icon";
import { GuideCard } from "./parts";
import "./chrisima.css";

export async function generateMetadata(): Promise<Metadata> {
  const top = liveGuides()[0];
  return {
    title: "Χρήσιμα για οδηγούς",
    description: "Οδηγοί και συγκρίσεις αυτοκινήτων για τον οδηγό στην Ελλάδα: τέλη κυκλοφορίας, ΚΤΕΟ, προθεσμίες, κόστη και συντήρηση, απλά και ενημερωμένα.",
    alternates: { canonical: "/chrisima" },
    openGraph: top ? { images: [{ url: coverOf(top), width: 1200, height: 630 }] } : undefined,
  };
}
export const revalidate = 3600; // the countdown changes daily

const CAT_ICON: Record<string, IconName> = { "Προθεσμίες": "cal", "Κόστη": "euro", "Συντήρηση": "wrench", "Συγκρίσεις": "car" };

// Days until the road tax deadline (31/12), Athens date.
function roadTaxDays() {
  const t = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Athens" }));
  const end = new Date(t.getFullYear(), 11, 31);
  return Math.round((end.getTime() - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) / 864e5);
}

export default async function Page() {
  const p = await getProfile();
  const GUIDES = liveGuides();
  const [top, ...rest] = GUIDES;
  const days = roadTaxDays();
  const ld = [
    crumbs([["Tutumu", "/"], ["Χρήσιμα", "/chrisima"]]),
    { "@context": "https://schema.org", "@type": "ItemList", itemListElement: GUIDES.map((g, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/chrisima/${g.slug}`, name: g.title })) },
  ];
  const tools: [string, IconName, string, string][] = [
    ["/chrisima/teli-kykloforias-2027#ypologistis", "receipt", "Υπολογιστής τελών 2027", "Βάλε κυβικά ή CO₂ και δες το ποσό"],
    ["/#dokimase", "badge", "Πότε λήγει το ΚΤΕΟ;", "Δες πότε θα σου το θυμίσουμε"],
    ["/epixeiriseis", "search", "Βρες συνεργείο", "Τιμές, ωράριο και κριτικές"],
  ];
  return (
    <main className="wrap gd-idx">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(ld)} />

      <section className="gx-hero">
        <div className="gx-hero-t">
          <span className="gx-pill"><Icon n="spark" s={14} /> Νέος οδηγός κάθε Τετάρτη, σύγκριση κάθε Πέμπτη</span>
          <h1>Χρήσιμα για οδηγούς</h1>
          <p>Προθεσμίες, κόστη και συντήρηση του αυτοκινήτου, απλά και ενημερωμένα. Χωρίς ψιλά γράμματα.</p>
          <nav className="gx-cats" aria-label="Κατηγορίες">
            {CATEGORIES.map((c) => <a key={c} href={`#${encodeURIComponent(c)}`}><Icon n={CAT_ICON[c]} s={16} /> {c}<small>{GUIDES.filter((g) => g.category === c).length}</small></a>)}
          </nav>
        </div>
        {days >= 0 && days <= 45 ? (
          <Link className="gx-count" href="/chrisima/teli-kykloforias-2027">
            <small>Τέλη κυκλοφορίας 2027</small>
            <b>{days}</b><span>{days === 1 ? "μέρα" : "μέρες"} μέχρι τις 31/12</span>
            <em>Υπολόγισε πόσα πληρώνεις <Icon n="chevron" s={16} /></em>
          </Link>
        ) : (
          <Link className="gx-count" href={p ? "/garage" : "/eggrafi"}>
            <small>Υπενθυμίσεις</small><b><Icon n="bell" s={44} /></b><span>ΚΤΕΟ, ασφάλεια, τέλη, service</span>
            <em>{p ? "Το γκαράζ μου" : "Γράψου δωρεάν"} <Icon n="chevron" s={16} /></em>
          </Link>
        )}
      </section>

      <div className="gx-main">
        {top && <GuideCard g={top} big />}
        <aside className="gx-side" aria-label="Πρόσφατα">
          <h2>Πρόσφατα</h2>
          {rest.slice(0, 4).map((g) => (
            <Link key={g.slug} className="gx-row" href={`/chrisima/${g.slug}`}>
              <Image src={coverOf(g)} alt="" width={1200} height={630} sizes="120px" />
              <span><small>{g.category} · {g.minutes}′</small><b>{g.title}</b><small>{fmtDate(g.updated)}</small></span>
            </Link>
          ))}
          <div className="gx-tools">
            {tools.map(([href, ic, t, d]) => (
              <Link key={href} href={href} className="gx-tool"><span className="gx-ic"><Icon n={ic} s={20} /></span><span><b>{t}</b><small>{d}</small></span><Icon n="chevron" s={16} /></Link>
            ))}
          </div>
        </aside>
      </div>

      <div className="gx-cols">
        {CATEGORIES.map((c) => {
          const list = GUIDES.filter((g) => g.category === c), soon = UPCOMING.filter((u) => u.category === c);
          return (
            <section key={c} id={c} className="gx-col">
              <h2><span className="gx-ic"><Icon n={CAT_ICON[c]} s={18} /></span> {c}</h2>
              {list.map((g) => <GuideCard key={g.slug} g={g} />)}
              {soon.map((u) => (
                <div key={u.title} className="gx-soon"><Icon n={u.icon} s={18} /><span>{u.title}</span><em>Σύντομα</em></div>
              ))}
            </section>
          );
        })}
      </div>

      <section className="gx-cta">
        <div>
          <h2>Μην τα θυμάσαι όλα εσύ</h2>
          <p>Βάλε το αυτοκίνητό σου στο Tutumu και σου στέλνουμε υπενθύμιση 30 και 7 μέρες πριν από ΚΤΕΟ, ασφάλεια, τέλη και service.</p>
        </div>
        <Link className="btn yel lg" href={p ? "/garage" : "/eggrafi"}>{p ? "Πήγαινε στο γκαράζ" : "Γράψου δωρεάν"}</Link>
      </section>
    </main>
  );
}
