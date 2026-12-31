import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { listCustomers, type Customer } from "@/lib/customers";
import { addDays, whenText } from "@/lib/bookings";
import { eur, fmtDate, today } from "@/lib/cars";
import Icon from "@/components/Icon";
import { NEEDS, NEED_OF } from "@/lib/needs";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Πελάτες" };
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[\s-]/g, "");

// Filters and sorting, all in the URL so a view can be bookmarked or shared.
const FILTERS: [string, string, (c: Customer, t: string) => boolean][] = [
  ["", "Όλοι", () => true],
  ["epomeno", "Με επόμενο ραντεβού", (c) => c.upcoming > 0],
  ["neoi", "Νέοι (30 μέρες)", (c, t) => c.first >= addDays(t, -30)],
  ["30meres", "Χωρίς επίσκεψη 30+ μέρες", (c, t) => !c.upcoming && !!c.last && c.last < addDays(t, -30)],
  ["anenergoi", "Χωρίς επίσκεψη 6+ μήνες", (c, t) => !c.upcoming && !!c.last && c.last < addDays(t, -182)],
  ["den-irthan", "Δεν ήρθαν", (c) => c.noShow > 0],
  ["prosklisi", "Χωρίς λογαριασμό", (c) => c.invite],
  ...NEEDS.map((n) => [n.k, n.short, (c: Customer) => c.needs.includes(n.k)] as [string, string, (c: Customer, t: string) => boolean]),
];
const SORTS: [string, string, (a: Customer, b: Customer) => number][] = [
  ["", "Πιο πρόσφατοι", (a, b) => (b.next || b.last).localeCompare(a.next || a.last)],
  ["ergasies", "Περισσότερες εργασίες", (a, b) => b.jobs - a.jobs || b.revenue - a.revenue],
  ["tziros", "Μεγαλύτερος τζίρος", (a, b) => b.revenue - a.revenue],
  ["rantevou", "Περισσότερα ραντεβού", (a, b) => b.bookings - a.bookings],
  ["onoma", "Όνομα Α–Ω", (a, b) => a.name.localeCompare(b.name, "el")],
];
type SP = { q?: string; f?: string; marka?: string; sort?: string };

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole("business");
  const [data, sp] = await Promise.all([getMyBusiness(me.id), searchParams]);
  if (!data) redirect("/epixeirisi");
  const all = await listCustomers(data.biz.id);
  const t = today();
  const q = sp.q ?? "", n = norm(q);
  const filter = FILTERS.find(([k]) => k === (sp.f ?? "")) ?? FILTERS[0];
  const sort = SORTS.find(([k]) => k === (sp.sort ?? "")) ?? SORTS[0];
  const brands = [...new Set(all.flatMap((c) => c.brands))].filter(Boolean).sort((a, b) => a.localeCompare(b, "el"));
  const marka = brands.includes(sp.marka ?? "") ? sp.marka! : "";
  const list = all
    .filter((c) => filter[2](c, t))
    .filter((c) => !marka || c.brands.includes(marka))
    .filter((c) => !n || norm([c.name, c.phone, c.email, ...c.cars].join(" ")).includes(n))
    .sort(sort[2]);
  const active = data.biz.status === "active";
  const url = (o: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ q, f: sp.f ?? "", marka, sort: sp.sort ?? "", ...o }).filter(([, v]) => v) as [string, string][]);
    return `/epixeirisi/pelates${p.size ? `?${p}` : ""}`;
  };
  const sum = (f: (c: Customer) => number, l = all) => l.reduce((x, c) => x + f(c), 0);
  const kpis: [string, string, string][] = [
    [String(all.length), "πελάτες", `${all.filter((c) => c.first >= addDays(t, -30)).length} νέοι τις τελευταίες 30 μέρες`],
    [String(sum((c) => c.upcoming)), "επόμενα ραντεβού", `${sum((c) => c.bookings)} ραντεβού συνολικά`],
    [String(sum((c) => c.jobs)), "εργασίες", `${all.filter((c) => c.jobs > 1).length} πελάτες ξαναήρθαν`],
    [eur(sum((c) => c.revenue)), "τζίρος", "από τις εργασίες που κατέγραψες"],
  ];
  const filtered = list.length !== all.length;

  return (
    <>
      <div className="head-row"><h1>Πελάτες</h1>
        {active && <Link className="btn sm" href="/epixeirisi/rantevou?nea=1" scroll={false}><Icon n="plus" s={18} /> Νέα καταχώριση</Link>}</div>
      <p className="meta">Οδηγοί που εξυπηρέτησες και πελάτες που κατέγραψες χωρίς λογαριασμό. Οι ετικέτες δείχνουν ποιοι θέλουν service, ΚΤΕΟ ή ελαστικά μέσα στον μήνα και ποιοι κάνουν τακτικά detailing σε σένα: πάρε τους τηλέφωνο πριν πάνε αλλού.</p>

      {all.length > 0 && (
        <>
          <div className="crm-kpis">{kpis.map(([v, l, s]) => <div key={l} className="crm-kpi"><b>{v}</b><span>{l}</span><small>{s}</small></div>)}</div>

          <form className="crm-tools" role="search">
            <input type="hidden" name="f" value={sp.f ?? ""} />
            <div className="ne-row"><input name="q" defaultValue={q} placeholder="Όνομα, τηλέφωνο ή πινακίδα" aria-label="Αναζήτηση πελάτη" />
              <button className="btn ghost" aria-label="Αναζήτηση"><Icon n="search" s={18} /></button></div>
            <div className="two">
              <div><label htmlFor="marka">Μάρκα</label><select id="marka" name="marka" defaultValue={marka}><option value="">Όλες</option>{brands.map((b) => <option key={b}>{b}</option>)}</select></div>
              <div><label htmlFor="sort">Ταξινόμηση</label><select id="sort" name="sort" defaultValue={sp.sort ?? ""}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            </div>
            <button className="btn sm crm-apply">Εφαρμογή</button>
          </form>
          <nav className="chips crm-chips" aria-label="Φίλτρα">{FILTERS.map(([k, l, fn]) => (
            <Link key={k} href={url({ f: k })} className={`chip${filter[0] === k ? " on" : ""}`} scroll={false}>{l} <small>{all.filter((c) => fn(c, t)).length}</small></Link>
          ))}</nav>
          <p className="meta crm-count">{filtered ? <>Βρέθηκαν <b>{list.length}</b> από {all.length} · <Link className="clr-f" href="/epixeirisi/pelates"><Icon n="x" s={14} /> Καθαρισμός φίλτρων</Link></> : <>{all.length} πελάτες</>}</p>
        </>
      )}

      {list.length ? (
        <>
          <ul className="cust-list crm-list">{list.map((c) => (
            <li key={c.key}><Link href={`/epixeirisi/pelates/${c.key}`}>
              <span className="dr-av"><Icon n="user" s={20} /></span>
              <span className="cust-b">
                <b>{c.name}</b>{c.invite && <> <span className="tag-inv">χωρίς λογαριασμό</span></>}
                <span className="meta">{c.cars.join(", ")}</span>
                {c.needs.length > 0 && <span className="need-tags">{c.needs.map((k) => <span key={k} className="need-tag"><Icon n={NEED_OF[k].icon} s={12} /> {NEED_OF[k].short}</span>)}</span>}
                <span className="crm-nums">
                  <span><b>{c.bookings}</b> ραντεβού</span><span><b>{c.jobs}</b> εργασίες</span>{c.revenue > 0 && <span><b>{eur(c.revenue)}</b></span>}
                  {c.noShow > 0 && <span className="crm-warn">{c.noShow} δεν ήρθε</span>}
                </span>
                <span className="meta">{c.next ? <span className="crm-next"><Icon n="cal" s={13} /> {whenText(c.next)}</span> : c.last ? `Τελευταία επίσκεψη ${fmtDate(c.last)}` : ""}{c.phone ? ` · ${c.phone}` : ""}</span>
              </span>
              <Icon n="chevron" s={18} />
            </Link></li>
          ))}</ul>

          <div className="crm-table-w"><table className="crm-table">
            <thead><tr><th>Πελάτης</th><th>Αυτοκίνητα</th><th className="n">Ραντεβού</th><th className="n">Εργασίες</th><th className="n">Τζίρος</th><th>Επόμενο ραντεβού</th><th>Τελευταία επίσκεψη</th></tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.key}>
                <td><Link href={`/epixeirisi/pelates/${c.key}`}><b>{c.name}</b></Link>{c.invite && <> <span className="tag-inv">χωρίς λογαριασμό</span></>}<br /><span className="meta">{c.phone}</span>{c.needs.length > 0 && <span className="need-tags">{c.needs.map((k) => <span key={k} className="need-tag"><Icon n={NEED_OF[k].icon} s={12} /> {NEED_OF[k].short}</span>)}</span>}</td>
                <td>{c.cars.map((x) => <div key={x}>{x}</div>)}</td>
                <td className="n">{c.bookings}{c.noShow > 0 && <div className="crm-warn">{c.noShow} δεν ήρθε</div>}</td>
                <td className="n">{c.jobs}</td>
                <td className="n">{c.revenue > 0 ? eur(c.revenue) : "—"}</td>
                <td>{c.next ? whenText(c.next) : "—"}</td>
                <td>{c.last ? fmtDate(c.last) : "—"}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </>
      ) : (
        <div className="empty-b"><Icon n="users" s={30} /><p>{all.length ? <><b>Κανένας πελάτης με αυτά τα φίλτρα.</b> <Link href="/epixeirisi/pelates">Δες όλους</Link></> : <><b>Δεν έχεις πελάτες ακόμα.</b> Μόλις κλείσει κάποιος ραντεβού ή καταχωρήσεις μια εργασία, θα εμφανιστεί εδώ.</>}</p></div>
      )}
    </>
  );
}
