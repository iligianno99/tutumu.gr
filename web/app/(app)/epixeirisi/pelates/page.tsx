import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { listCustomers } from "@/lib/customers";
import { fmtDate } from "@/lib/cars";
import Icon from "@/components/Icon";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Πελάτες" };
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[\s-]/g, "");

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireRole("business");
  const [data, { q = "" }] = await Promise.all([getMyBusiness(me.id), searchParams]);
  if (!data) redirect("/epixeirisi");
  const all = await listCustomers(data.biz.id);
  const n = norm(q);
  const list = n ? all.filter((c) => norm([c.name, c.phone, c.email, ...c.cars].join(" ")).includes(n)) : all;
  const active = data.biz.status === "active";

  return (
    <>
      <div className="head-row"><h1>Πελάτες</h1>
        {active && <Link className="btn sm" href="/epixeirisi/rantevou?nea=1" scroll={false}><Icon n="plus" s={18} /> Νέα καταχώριση</Link>}</div>
      <p className="meta">Οδηγοί που εξυπηρέτησες και πελάτες που κατέγραψες χωρίς λογαριασμό.</p>
      {all.length > 5 && (
        <form className="ne-row cust-q" role="search">
          <input name="q" defaultValue={q} placeholder="Όνομα, τηλέφωνο ή πινακίδα" aria-label="Αναζήτηση πελάτη" />
          <button className="btn ghost"><Icon n="search" s={18} /></button>
        </form>
      )}
      {list.length ? (
        <ul className="cust-list">{list.map((c) => (
          <li key={c.key}><Link href={`/epixeirisi/pelates/${c.key}`}>
            <span className="dr-av"><Icon n="user" s={20} /></span>
            <span className="cust-b">
              <b>{c.name}</b>{c.invite && <> <span className="tag-inv">πρόσκληση</span></>}
              <span className="meta">{c.cars.join(", ")}</span>
              <span className="meta">{c.phone || c.email}{c.last ? ` · τελευταία ${fmtDate(c.last)}` : ""}</span>
            </span>
            <Icon n="chevron" s={18} />
          </Link></li>
        ))}</ul>
      ) : (
        <div className="empty-b"><Icon n="users" s={30} /><p>{q ? <><b>Δεν βρέθηκε πελάτης.</b> Δοκίμασε άλλη αναζήτηση.</> : <><b>Δεν έχεις πελάτες ακόμα.</b> Μόλις κλείσει κάποιος ραντεβού ή καταχωρήσεις μια εργασία, θα εμφανιστεί εδώ.</>}</p></div>
      )}
    </>
  );
}
