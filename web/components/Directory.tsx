import DirSort from "@/components/DirSort";
import { areaCoords } from "@/lib/areaCoords";
import BrandPick from "@/components/BrandPick";
import BrandBadge from "@/components/BrandBadge";
import Link from "next/link";
import BizCard, { type CardBiz } from "@/components/BizCard";
import Icon from "@/components/Icon";
import { BIZ_TYPES, slugify } from "@/lib/biz";
import { BRANDS } from "@/lib/cars";

const BRANDS_AZ = [...BRANDS].sort((a, b) => a.localeCompare(b, "el"));

// The directory: filters (a plain GET form, so it works without JavaScript) and the results.
export default function Directory({ list, areas, f, title, intro }: {
  list: CardBiz[]; areas: { slug: string; name: string; n: number }[];
  f: { type?: string; area?: string; brand?: string; q?: string }; title: string; intro?: string;
}) {
  const any = !!(f.type || f.area || f.brand || f.q);
  return (
    <>
      <h1>{title}</h1>
      {intro && <p className="meta dir-intro">{intro}</p>}
      <form className="dir-f" action="/epixeiriseis" role="search">
        <div className="dir-q"><Icon n="search" s={18} /><input name="q" defaultValue={f.q} placeholder="π.χ. λάδια, κλιματισμός, όνομα" aria-label="Αναζήτηση" /></div>
        <select name="typos" defaultValue={f.type ?? ""} aria-label="Τύπος"><option value="">Όλοι οι τύποι</option>{BIZ_TYPES.map((t) => <option key={t.slug} value={t.slug}>{t.plural}</option>)}</select>
        <select name="perioxi" defaultValue={f.area ?? ""} aria-label="Περιοχή"><option value="">Όλες οι περιοχές</option>{areas.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}</select>
        <BrandPick name="marka" value={f.brand ?? ""} all="Όλες οι μάρκες" options={BRANDS_AZ.map((b) => ({ v: slugify(b), l: b, badge: <BrandBadge brand={b} size={24} /> }))} />
        <button className="btn">Αναζήτηση</button>
      </form>
      <nav className="dir-types" aria-label="Τύποι επιχειρήσεων">
        {BIZ_TYPES.map((t) => <Link key={t.slug} href={`/epixeiriseis/${t.slug}`} className={f.type === t.slug ? "on" : undefined}><Icon n={t.icon as "store"} s={16} /> {t.plural}</Link>)}
      </nav>
      {!list.length && <p className="meta">0 επιχειρήσεις{any && <> · <Link className="clr-f" href="/epixeiriseis"><Icon n="x" s={14} /> Καθαρισμός φίλτρων</Link></>}</p>}
      {list.length ? (
        <DirSort head={<p className="meta">{list.length === 1 ? "1 επιχείρηση" : `${list.length} επιχειρήσεις`}{any && <> · <Link className="clr-f" href="/epixeiriseis"><Icon n="x" s={14} /> Καθαρισμός φίλτρων</Link></>}</p>} items={list.map((b) => ({ id: b.id, node: <BizCard b={b} />, at: b.lat != null && b.lng != null ? [b.lat, b.lng] as [number, number] : areaCoords(b.area), rating: Number(b.rating ?? 0), reviews: b.review_count ?? 0 }))} />
      ) : (
        <div className="empty-b"><Icon n="search" s={30} />
          <p><b>{any ? "Δεν βρήκαμε επιχείρηση με αυτά τα φίλτρα." : "Ο κατάλογος μόλις ξεκινά."}</b> {any ? "Δοκίμασε άλλη περιοχή ή βγάλε κάποιο φίλτρο." : "Οι πρώτες επιχειρήσεις μπαίνουν αυτές τις μέρες."} Έχεις επιχείρηση; <Link href="/eggrafi/epixeirisi">Βάλ’ την δωρεάν</Link>.</p></div>
      )}
    </>
  );
}
