import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile, homeOf } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import { NewsSeen } from "@/components/NewsCard";
import { energy } from "@/lib/fuel";
import { fmtDate } from "@/lib/cars";
import { newsFor, latestNews } from "@/lib/whatsnew";
import "../garage.css";

export const metadata: Metadata = { title: "Τι νέο υπάρχει", robots: { index: false } };

const MONTHS = ["Ιανουάριος", "Φεβρουάριος", "Μάρτιος", "Απρίλιος", "Μάιος", "Ιούνιος", "Ιούλιος", "Αύγουστος", "Σεπτέμβριος", "Οκτώβριος", "Νοέμβριος", "Δεκέμβριος"];

// «Τι νέο υπάρχει»: every new feature for the signed-in user's audience, newest first, grouped by month (lib/whatsnew.ts).
export default async function Page() {
  const me = await getProfile();
  if (!me) redirect("/eisodos");
  if (me.role === "admin") redirect(homeOf("admin"));
  const who = me.role === "business" ? "business" : "owner";
  let car: { id: string; fuel: string | null } | undefined;
  if (who === "owner") {
    const supabase = await createClient();
    const { data } = await supabase.from("cars").select("id, fuel").eq("owner_id", me.id).order("created_at").limit(1);
    car = data?.[0];
  }
  const items = newsFor(who);
  const latest = latestNews(who);
  const groups: [string, typeof items][] = [];
  for (const n of items) {
    const k = `${MONTHS[Number(n.d.slice(5, 7)) - 1]} ${n.d.slice(0, 4)}`;
    const g = groups.find(([m]) => m === k);
    if (g) g[1].push(n); else groups.push([k, [n]]);
  }
  const link = (h: string) => (h.includes("{car}") ? (car ? h.replaceAll("{car}", car.id) : "/garage/new") : h);
  return (
    <div className="narrow-f tn">
      <NewsSeen latest={latest} />
      <p className="tn-tag"><Icon n="megaphone" s={16} /> Νέα στο Tutumu</p>
      <h1>Τι νέο υπάρχει</h1>
      <p className="meta">{who === "owner" ? "Ό,τι προσθέτουμε για εσένα και το αυτοκίνητό σου, με το πιο πρόσφατο πρώτο." : "Ό,τι προσθέτουμε για την επιχείρησή σου, με το πιο πρόσφατο πρώτο."}</p>
      {groups.map(([m, list]) => (
        <section key={m} className="tn-month">
          <h2 className="tn-m">{m}</h2>
          <ol className="tn-list">
            {list.map((it) => {
              const ev = it.ic === "fuel" && energy(car?.fuel).ev;
              const needsCar = it.href.includes("{car}") && !car;
              return (
                <li key={it.t} className="panel">
                  <div className="tn-h"><i><Icon n={ev ? "bolt" : it.ic} s={24} /></i><div><h3>{it.t}</h3><small>{fmtDate(it.d)}{it.d === latest ? " · Νέο" : ""}</small></div></div>
                  <p>{it.text}</p>
                  <p className="tn-where" aria-label="Πού θα το βρεις"><Icon n="pin" s={14} />{it.where.map((w, j) => <span key={j}>{j > 0 && <Icon n="chevron" s={12} />}{w}</span>)}</p>
                  <ul>{it.pts.map((p) => <li key={p}><Icon n="check" s={16} /> {p}</li>)}</ul>
                  <Link className="btn yel full" href={link(it.href)}>{needsCar ? "Πρόσθεσε αυτοκίνητο" : ev ? "Άνοιξε τις φορτίσεις" : it.cta} <Icon n="arrow" s={16} /></Link>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      <p className="meta tn-end">Έχεις ιδέα για κάτι που θα σε βοηθούσε; Γράψε μας στο hello@tutumu.gr.</p>
    </div>
  );
}
