import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { crumbs, ldJson, SITE } from "@/lib/site";
import { coverOf, isLive, type Guide, ARTICLE_BY, SOURCES } from "@/lib/guides";
import { fmtDate } from "@/lib/cars";
import GuideSticky from "@/components/GuideSticky";
import Icon from "@/components/Icon";
import { EndCta, GuideHead, Related, Sources, Toc } from "./parts";
import "./chrisima.css";

// Shell of a written guide (own folder under app/chrisima): metadata, scheduling gate, JSON-LD, head, key facts,
// table of contents, FAQ, end CTA, related and the mobile sign-up bar. The page passes only its content.
// Before its `published` date the page is a 404 for everyone except admins (banner «Προγραμματισμένο»).

export const guideMeta = (g: Guide, title: string, desc: string): Metadata => ({
  title, description: desc, alternates: { canonical: `/chrisima/${g.slug}` },
  openGraph: { title, description: desc, url: `/chrisima/${g.slug}`, type: "article", publishedTime: g.published, modifiedTime: g.updated, images: [{ url: coverOf(g), width: 1200, height: 630, alt: g.title }] },
  twitter: { card: "summary_large_image", images: [coverOf(g)] },
});

export async function GuideShell({ g, crumb, headline, desc, lead, keys, toc, faq, note, children }: {
  g: Guide; crumb: string; headline: string; desc: string; lead: string; keys: [string, string][];
  toc: [string, string][]; faq: [string, string][]; note: string; children: ReactNode;
}) {
  const p = await getProfile();
  const scheduled = !isLive(g);
  if (scheduled && p?.role !== "admin") notFound();
  const path = `/chrisima/${g.slug}`;
  const ld = [
    crumbs([["Tutumu", "/"], ["Χρήσιμα", "/chrisima"], [crumb, path]]),
    { "@context": "https://schema.org", "@type": "Article", headline, description: desc, inLanguage: "el", url: `${SITE}${path}`, image: `${SITE}${coverOf(g)}`, datePublished: g.published, dateModified: g.updated, ...ARTICLE_BY, ...(SOURCES[g.slug] ? { citation: SOURCES[g.slug].map(([, u]) => u) } : {}) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];
  return (
    <main className="wrap gd">
      {!scheduled && <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(ld)} />}
      {scheduled && <p className="cmp-sched"><Icon n="cal" s={18} /> Προγραμματισμένο: δημοσιεύεται στις {fmtDate(g.published)}. Το βλέπεις μόνο εσύ ως διαχειριστής.</p>}
      <GuideHead g={g} lead={lead} />
      <div className="gd-keys">{keys.map(([b, s]) => <div key={b}><b>{b}</b><span>{s}</span></div>)}</div>
      <Toc items={[...toc, ["erotiseis", "Συχνές ερωτήσεις"]]} />
      {children}
      <Sources slug={g.slug} />
      <h2 id="erotiseis">Συχνές ερωτήσεις</h2>
      <div className="faq">{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      <EndCta signedIn={!!p} />
      <Related g={g} />
      {!p && <GuideSticky />}
      <p className="gd-upd">Ενημερώθηκε {fmtDate(g.updated)}. {note}</p>
    </main>
  );
}

/** The yellow sign-up box inside a guide. */
export async function GuideBox({ text }: { text: string }) {
  const p = await getProfile();
  return <div className="gd-box"><p>{text}</p><Link className="btn yel" href={p ? "/garage" : "/eggrafi"}>{p ? "Πήγαινε στο γκαράζ μου" : "Γράψου δωρεάν"}</Link></div>;
}
