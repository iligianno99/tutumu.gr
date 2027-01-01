import SocialLinks from "@/components/SocialLinks";
import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/Icon";
import { fmtDate } from "@/lib/cars";
import { SOURCES, coverOf, related, type Guide } from "@/lib/guides";

// Shared pieces of a guide page: header with cover, table of contents, related guides, end call to action.

export function GuideHead({ g, lead }: { g: Guide; lead: string }) {
  return (
    <header className="gd-head">
      <nav className="gd-crumb" aria-label="Διαδρομή"><Link href="/chrisima">Χρήσιμα</Link> › {g.category}</nav>
      <h1>{g.title}</h1>
      <p className="gd-lead">{lead}</p>
      <p className="gd-meta"><Icon n="cal" s={16} /> Ενημερώθηκε {fmtDate(g.updated)} · <Icon n="book" s={16} /> {g.minutes}′ ανάγνωση</p>
      <Image className="gd-cover" src={coverOf(g)} alt={`${g.title}: εξώφυλλο οδηγού Tutumu`} width={1200} height={630} priority sizes="(max-width: 800px) 100vw, 760px" />
    </header>
  );
}

export function Toc({ items }: { items: [string, string][] }) {
  return (
    <nav className="gd-toc" aria-label="Περιεχόμενα">
      <b>Σε αυτόν τον οδηγό</b>
      <ol>{items.map(([id, l]) => <li key={id}><a href={`#${id}`}>{l}</a></li>)}</ol>
    </nav>
  );
}

export function GuideCard({ g, big }: { g: Guide; big?: boolean }) {
  return (
    <Link className={`gd-card${big ? " big" : ""}`} href={`/chrisima/${g.slug}`}>
      <Image src={coverOf(g)} alt="" width={1200} height={630} sizes={big ? "(max-width: 800px) 100vw, 760px" : "(max-width: 800px) 100vw, 380px"} />
      <div className="gd-card-b">
        <span className="gd-cat">{g.category}</span>
        <h2>{g.title}</h2>
        <p>{g.desc}</p>
        <small>{fmtDate(g.updated)} · {g.minutes}′ ανάγνωση</small>
      </div>
    </Link>
  );
}

export function Related({ g }: { g: Guide }) {
  const list = related(g);
  return (
    <section className="gd-rel" aria-label="Σχετικοί οδηγοί">
      <h2>Διάβασε επίσης</h2>
      {list.length ? <div className="gd-grid">{list.map((x) => <GuideCard key={x.slug} g={x} />)}</div>
        : <Link className="gd-more" href="/epixeiriseis"><Icon n="search" s={20} /> <span><b>Βρες συνεργείο κοντά σου</b><small>Τιμές, ωράριο και κριτικές από οδηγούς</small></span><Icon n="chevron" s={18} /></Link>}
    </section>
  );
}

export function EndCta({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="gd-cta" id="ypenthymisi">
      <h2>Μην το ξεχάσεις του χρόνου</h2>
      <p>Το Tutumu σού θυμίζει τέλη κυκλοφορίας, ΚΤΕΟ, ασφάλεια και service πριν λήξουν. Δωρεάν.</p>
      <Link className="btn yel" href={signedIn ? "/garage" : "/eggrafi"}>{signedIn ? "Πήγαινε στο γκαράζ μου" : "Θέλω υπενθύμιση δωρεάν"}</Link>
      <p className="gd-follow">Κάθε εβδομάδα νέα tips για το αυτοκίνητο: <SocialLinks /></p>
    </div>
  );
}

/** «Επίσημες πηγές»: where the reader can check the official, current details (SOURCES in lib/guides.ts). */
export function Sources({ slug }: { slug: string }) {
  const src = SOURCES[slug];
  if (!src?.length) return null;
  return (
    <section className="gd-src" aria-labelledby="piges">
      <h2 id="piges">Επίσημες πηγές</h2>
      <p>Για τα πιο πρόσφατα επίσημα στοιχεία:</p>
      <ul>{src.map(([l, u]) => <li key={u + l}><a href={u} target="_blank" rel="noopener noreferrer">{l}</a> <small>({u.replace(/^https:\/\/(www\.)?/, "")})</small></li>)}</ul>
    </section>
  );
}
