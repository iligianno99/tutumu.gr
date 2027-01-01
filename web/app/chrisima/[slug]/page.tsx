import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { crumbs, ldJson, SITE } from "@/lib/site";
import { coverOf, guide, isLive, ARTICLE_BY, SOURCES } from "@/lib/guides";
import { annual, comparison, COST, PRICES_AS_OF, type Car } from "@/lib/comparisons";
import GuideSticky from "@/components/GuideSticky";
import Icon from "@/components/Icon";
import { fmtDate } from "@/lib/cars";
import { GuideHead, Related, Toc, Sources } from "../parts";
import "../chrisima.css";

// Car comparisons («Συγκρίσεις»). The guides with their own folder (taxidi-giortes, …) are served by those pages;
// this one serves the slugs in lib/comparisons.ts, and only from their Thursday on (`published` in lib/guides.ts).
type P = { params: Promise<{ slug: string }> };

// Before its day a comparison is a 404 for everyone except admins, who see it with a «scheduled» banner (to check it).
const load = async (slug: string) => {
  const c = comparison(slug), g = c && guide(slug);
  if (!c || !g) return null;
  if (isLive(g)) return { c, g, scheduled: false };
  const p = await getProfile();
  return p?.role === "admin" ? { c, g, scheduled: true } : null;
};

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const d = await load((await params).slug);
  if (!d) return { title: "Δεν βρέθηκε", robots: { index: false } };
  const { g } = d, path = `/chrisima/${g.slug}`;
  return {
    ...(d.scheduled ? { robots: { index: false, follow: false } } : {}),
    title: g.title, description: g.desc, alternates: { canonical: path },
    openGraph: { title: g.title, description: g.desc, url: path, type: "article", publishedTime: g.published, modifiedTime: g.updated, images: [{ url: coverOf(g), width: 1200, height: 630, alt: g.title }] },
    twitter: { card: "summary_large_image", images: [coverOf(g)] },
  };
}

const eur = (n: number) => `${n.toLocaleString("el-GR")} €`;
const consumption = (c: Car) => `${c.use.toLocaleString("el-GR")} ${c.fuel === "ev" ? "kWh" : "λτ."}/100 χλμ.`;

export default async function Page({ params }: P) {
  const d = await load((await params).slug);
  if (!d) notFound();
  const { c, g, scheduled } = d;
  const p = await getProfile();
  const go = p ? "/garage" : "/eggrafi";
  const path = `/chrisima/${g.slug}`;
  const ya = annual(c.a), yb = annual(c.b);
  const cheaper = c.a.price <= c.b.price ? c.a : c.b, diff = Math.abs(c.a.price - c.b.price);
  const lessRun = ya.total <= yb.total ? c.a : c.b, runDiff = Math.abs(ya.total - yb.total);

  const rows: [string, string, string][] = [
    ["Τιμή από", `${eur(c.a.price)}${c.a.priceNote ? ` (${c.a.priceNote})` : ""}`, `${eur(c.b.price)}${c.b.priceNote ? ` (${c.b.priceNote})` : ""}`],
    ["Ισχύς", c.a.power, c.b.power],
    ["Κιβώτιο", c.a.gearbox, c.b.gearbox],
    [c.a.fuel === "ev" ? "Κατανάλωση ρεύματος" : "Κατανάλωση", `${consumption(c.a)} (${c.a.useNote})`, `${consumption(c.b)} (${c.b.useNote})`],
    ["Τέλη κυκλοφορίας / χρόνο", eur(ya.tax), eur(yb.tax)],
    ["Πορτμπαγκάζ", c.a.trunk ? `περίπου ${c.a.trunk} λτ.` : "–", c.b.trunk ? `περίπου ${c.b.trunk} λτ.` : "–"],
    ["Μήκος", c.a.length, c.b.length],
    ["Εγγύηση", c.a.warranty, c.b.warranty],
    [`Κόστος χρόνου (${c.a.fuel === "ev" ? "ρεύμα" : "καύσιμα"} + τέλη)`, eur(ya.total), eur(yb.total)],
  ];
  const toc: [string, string][] = [["pinakas", "Με μια ματιά"], ...c.sections.map((s) => [s.id, s.h] as [string, string]), ["poio", "Ποιο σου ταιριάζει"], ["erotiseis", "Συχνές ερωτήσεις"]];
  const ld = [
    crumbs([["Tutumu", "/"], ["Χρήσιμα", "/chrisima"], [`${c.a.short} ή ${c.b.short}`, path]]),
    { "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.desc, inLanguage: "el", url: `${SITE}${path}`, image: `${SITE}${coverOf(g)}`, datePublished: g.published, dateModified: g.updated, ...ARTICLE_BY, ...(SOURCES[g.slug] ? { citation: SOURCES[g.slug].map(([, u]) => u) } : {}) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: c.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];

  return (
    <main className="wrap gd">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(ld)} />
      {scheduled && <p className="cmp-sched"><Icon n="cal" s={18} /> Προγραμματισμένο: δημοσιεύεται στις {fmtDate(g.published)}. Το βλέπεις μόνο εσύ ως διαχειριστής.</p>}
      <GuideHead g={g} lead={c.lead} />
      <div className="gd-keys">
        <div><b>{diff ? `${eur(diff)} φθηνότερο` : "Ίδια τιμή"}</b><span>{diff ? `το ${cheaper.short} στην αγορά` : "στην αγορά"}</span></div>
        <div><b>{runDiff ? `${eur(runDiff)} / χρόνο` : "Ίδιο κόστος"}</b><span>{runDiff ? `λιγότερα για το ${lessRun.short} σε ${c.a.fuel === "ev" ? "ρεύμα" : "καύσιμα"} και τέλη` : "σε καύσιμα και τέλη"}</span></div>
        <div><b>{ya.tax === 0 && yb.tax === 0 ? "0 € τέλη" : `${eur(ya.tax)} / ${eur(yb.tax)}`}</b><span>{ya.tax === 0 && yb.tax === 0 ? "και για τα δύο" : `τέλη κυκλοφορίας ${c.a.short} / ${c.b.short}`}</span></div>
      </div>

      <Toc items={toc} />

      <h2 id="pinakas">Με μια ματιά</h2>
      <div className="cmp-grid" role="table" aria-label={`${c.a.short} και ${c.b.short}`}>
        <div className="cmp-r cmp-h" role="row"><span role="columnheader">{c.a.name}</span><span role="columnheader">{c.b.name}</span></div>
        {rows.map(([l, a, b], i) => (
          <div key={l} className={`cmp-r${i === rows.length - 1 ? " cmp-tot" : ""}`} role="row">
            <b role="rowheader">{l}</b><span role="cell">{a}</span><span role="cell">{b}</span>
          </div>
        ))}
      </div>
      <p className="cmp-note"><Icon n="info" s={16} /> Ενδεικτικές τιμές καταλόγου {PRICES_AS_OF} από τους επίσημους τιμοκαταλόγους και τον ελληνικό τύπο. Αλλάζουν με τις προσφορές: ζήτα πάντα γραπτή προσφορά. Κόστος χρόνου για {COST.km.toLocaleString("el-GR")} χλμ. με βενζίνη {COST.petrol.toLocaleString("el-GR")} €/λτ. και ρεύμα στο σπίτι {COST.kwh.toLocaleString("el-GR")} €/kWh.</p>

      {c.sections.map((s, i) => (
        <section key={s.id}>
          <h2 id={s.id}>{i + 1}. {s.h}</h2>
          {s.p.map((t) => <p key={t}>{t}</p>)}
          {s.id === "teli" && (
            <div className="gd-box">
              <p>Υπολόγισε τα τέλη για το δικό σου αυτοκίνητο και βάλε υπενθύμιση για ΚΤΕΟ, ασφάλεια και service. Δωρεάν.</p>
              <Link className="btn yel" href="/chrisima/teli-kykloforias-2027#ypologistis">Υπολογιστής τελών</Link>
            </div>
          )}
        </section>
      ))}

      <h2 id="poio">Ποιο σου ταιριάζει</h2>
      <div className="cmp-pick">
        {([[c.a, c.pick.a], [c.b, c.pick.b]] as [Car, string[]][]).map(([car, why]) => (
          <div key={car.short}>
            <h3>Πάρε το {car.short} αν…</h3>
            <ul>{why.map((w) => <li key={w}><Icon n="check" s={16} /> {w}</li>)}</ul>
          </div>
        ))}
      </div>
      <p className="cmp-verdict"><b>Η γνώμη μας:</b> {c.verdict}</p>

      <div className="gd-cta" id="ypenthymisi">
        <h2>Πήρες καινούργιο; Μην ξεχάσεις τίποτα</h2>
        <p>Βάλε το αυτοκίνητό σου στο Tutumu: σου θυμίζει ασφάλεια, τέλη, service και το πρώτο ΚΤΕΟ στα 4 χρόνια. Δωρεάν.</p>
        <Link className="btn yel" href={go}>{p ? "Πήγαινε στο γκαράζ μου" : "Θέλω υπενθύμιση δωρεάν"}</Link>
      </div>

      <h2 id="erotiseis">Συχνές ερωτήσεις</h2>
      <div className="faq">{c.faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>

      <Sources slug={g.slug} />
      <Related g={g} />
      {!p && <GuideSticky />}
      <p className="gd-upd">Τιμές και στοιχεία {PRICES_AS_OF}. Τα ποσά των τελών κυκλοφορίας είναι με την κλίμακα WLTP που ισχύει σήμερα και μπορεί να αλλάξουν.</p>
    </main>
  );
}
