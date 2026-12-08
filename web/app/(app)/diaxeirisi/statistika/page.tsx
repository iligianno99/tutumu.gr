import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import "../../garage.css";
import "../../epixeirisi/biz.css";
import "../admin.css";

export const metadata: Metadata = { title: "Στατιστικά" };

type Stats = {
  at: string; sessions30: number; converted30: number; views30: number; visits_since: string | null;
  drivers: Record<string, number>; business: Record<string, number>;
  cohorts: { w: string; n: number; ret: number[] | null }[];
};

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const ymd = (s: string) => new Date(s).toLocaleDateString("el-GR", { day: "numeric", month: "short" });

function Funnel({ rows }: { rows: [string, number, number?][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <ol className="adm-fun">
      {rows.map(([label, n, of], i) => (
        <li key={label}>
          <div className="adm-fun-l"><span>{label}</span><b>{n}</b>{of !== undefined && i > 0 ? <small>{pct(n, of)}%</small> : null}</div>
          <div className="adm-bar" aria-hidden><i style={{ width: `${Math.max(n ? 2 : 0, (n / max) * 100)}%` }} /></div>
        </li>
      ))}
    </ol>
  );
}

export default async function Page() {
  await requireRole("admin");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_stats");
  if (error || !data) return <><h1>Στατιστικά</h1><p className="meta">Δεν φορτώθηκαν τα στατιστικά.</p></>;
  const s = data as Stats;
  const d = s.drivers, b = s.business;

  const goals: { t: string; v: string; ok: boolean; warn: boolean; note: string }[] = [
    { t: "Εγγραφές οδηγών", v: `${d.signed} / 30`, ok: d.signed >= 30, warn: d.signed >= 15, note: "στόχος 30 πραγματικοί οδηγοί" },
    { t: "Έβαλαν αυτοκίνητο", v: `${pct(d.car, d.signed)}%`, ok: pct(d.car, d.signed) >= 70, warn: pct(d.car, d.signed) >= 50, note: "στόχος ≥ 70%" },
    { t: "Μέσο σκορ φακέλου", v: `${d.avg_score ?? 0}`, ok: (d.avg_score ?? 0) >= 60, warn: (d.avg_score ?? 0) >= 40, note: "στόχος ≥ 60" },
    { t: "ΚΤΕΟ & ασφάλεια", v: `${pct(d.kteo_ins, d.car)}%`, ok: pct(d.kteo_ins, d.car) >= 50, warn: pct(d.kteo_ins, d.car) >= 30, note: "στόχος ≥ 50% των αυτοκινήτων" },
    { t: "Έγραψαν εργασία", v: `${pct(d.job, d.signed)}%`, ok: pct(d.job, d.signed) >= 30, warn: pct(d.job, d.signed) >= 15, note: "στόχος ≥ 30%" },
    { t: "Επέστρεψαν σε 30 μέρες", v: d.old_enough ? `${pct(d.back30, d.old_enough)}%` : "—", ok: d.old_enough > 0 && pct(d.back30, d.old_enough) >= 40, warn: d.old_enough === 0 || pct(d.back30, d.old_enough) >= 20, note: d.old_enough ? `στόχος ≥ 40% · από ${d.old_enough} με 30+ μέρες` : "κανείς δεν έχει 30 μέρες ακόμα" },
    { t: "Επισκέψεις → εγγραφή", v: `${pct(s.converted30, s.sessions30)}%`, ok: pct(s.converted30, s.sessions30) >= 10, warn: pct(s.converted30, s.sessions30) >= 5, note: "στόχος ≥ 10% · 30 μέρες" },
  ];
  const weeks = Math.max(0, ...s.cohorts.map((c) => c.ret?.length ?? 0));

  return (
    <>
      <h1>Στατιστικά</h1>
      <p className="meta">Ζωντανά, χωρίς δοκιμαστικούς λογαριασμούς · ενημέρωση {new Date(s.at).toLocaleString("el-GR", { dateStyle: "short", timeStyle: "short" })}{s.visits_since ? ` · επισκέψεις από ${s.visits_since.slice(0, 10)}` : ""}</p>

      <div className="crm-kpis">
        <div className="crm-kpi"><b>{s.sessions30}</b><span>επισκέπτες</span><small>30 μέρες</small></div>
        <div className="crm-kpi"><b>{d.signed}</b><span>οδηγοί</span><small>+{d.signed7} αυτή την εβδομάδα</small></div>
        <div className="crm-kpi"><b>{b.active}</b><span>ενεργές επιχειρήσεις</span><small>{b.pending} προς έγκριση</small></div>
        <div className="crm-kpi"><b>{b.bookings}</b><span>ραντεβού</span><small>{b.completed} ολοκληρώθηκαν</small></div>
      </div>

      <section className="panel">
        <h2>Στόχοι επικύρωσης</h2>
        <ul className="adm-goals">
          {goals.map((g) => {
            const st = g.ok ? "ok" : g.warn ? "warn" : "bad";
            return (
              <li key={g.t} className={`adm-g ${st}`}>
                <span className="adm-dot" aria-hidden>{g.ok ? "✓" : g.warn ? "!" : "✕"}</span>
                <div><b>{g.t}</b><small>{g.note}</small></div>
                <strong>{g.v}</strong>
                <span className="sr-only">{g.ok ? "πετυχαίνει" : g.warn ? "κοντά" : "μακριά"}</span>
              </li>
            );
          })}
        </ul>
        <p className="meta">Οι υπόλοιποι στόχοι (συνεντεύξεις, πληρωμή) σημειώνονται χειροκίνητα στο PM.</p>
      </section>

      <section className="panel">
        <h2>Χωνί οδηγών</h2>
        <Funnel rows={[
          ["Επισκέπτες (30 μέρες)", s.sessions30],
          ["Εγγράφηκαν (30 μέρες)", s.converted30, s.sessions30],
          ["Οδηγοί συνολικά", d.signed],
          ["Έβαλαν αυτοκίνητο", d.car, d.signed],
          ["Σκορ ≥ 60", d.score60, d.car],
          ["ΚΤΕΟ & ασφάλεια", d.kteo_ins, d.car],
          ["Έγραψαν εργασία", d.job, d.signed],
          ["Έκλεισαν ραντεβού", d.booking, d.signed],
          ["Ξαναμπήκαν", d.came_back, d.signed],
        ]} />
      </section>

      <section className="panel">
        <h2>Χωνί επιχειρήσεων</h2>
        <Funnel rows={[
          ["Εγγράφηκαν", b.signed],
          ["Ενεργές", b.active, b.signed],
          ["Με υπηρεσίες", b.services, b.active],
          ["Με λογότυπο", b.logo, b.active],
          ["Προβολές σελίδων", b.views],
          ["Επαφές (κλήση/οδηγίες)", b.contacts, b.views],
          ["Ραντεβού", b.bookings, b.views],
          ["Ολοκληρώθηκαν", b.completed, b.bookings],
          ["Κριτικές", b.reviews, b.completed],
        ]} />
        <p className="meta">{b.no_show} δεν ήρθαν · {b.jobs} εργασίες καταχωρήθηκαν από συνεργεία · {b.bookings_driver} ραντεβού από οδηγούς της πλατφόρμας</p>
      </section>

      <section className="panel">
        <h2>Επιστροφή ανά εβδομάδα εγγραφής</h2>
        {s.cohorts.length ? (
          <div className="adm-coh-w">
            <table className="adm-coh">
              <thead><tr><th>Εβδομάδα</th><th className="n">Νέοι</th>{Array.from({ length: weeks }, (_, i) => <th key={i} className="n">Εβδ {i + 1}</th>)}</tr></thead>
              <tbody>
                {s.cohorts.map((c) => (
                  <tr key={c.w}>
                    <td>{ymd(c.w)}</td><td className="n">{c.n}</td>
                    {Array.from({ length: weeks }, (_, i) => {
                      const v = c.ret?.[i];
                      if (v === undefined || !c.n) return <td key={i} className="n na">·</td>;
                      const p = pct(v, c.n);
                      return <td key={i} className="n" style={{ ["--a" as string]: `${p}%` }} title={`${v} από ${c.n}`}>{p}%</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="meta">Δεν υπάρχουν ακόμα εγγραφές τις τελευταίες 8 εβδομάδες.</p>}
        <p className="meta">Ποσοστό οδηγών που συνδέθηκαν ξανά την Χ εβδομάδα μετά την εγγραφή τους.</p>
      </section>
    </>
  );
}
