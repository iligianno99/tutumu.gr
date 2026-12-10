import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import Icon, { type IconName } from "@/components/Icon";
import DateInput from "@/components/DateInput";
import AdminChart, { METRICS, type Series } from "@/components/AdminChart";
import { today, fmtDate } from "@/lib/cars";
import { addDays } from "@/lib/bookings";
import { channelLabel } from "@/lib/channels";
import "../../garage.css";
import "../../epixeirisi/biz.css";
import "../admin.css";

export const metadata: Metadata = { title: "Στατιστικά" };

type Stats = {
  at: string; sessions30: number; converted30: number; views30: number; visits_since: string | null; events_since: string | null;
  drivers: Record<string, number>; business: Record<string, number>;
  cohorts: { w: string; n: number; ret: number[] | null }[];
};

// Visitors who saw more than one page and pages per visitor (admin_engagement; staff sessions are left out everywhere).
type Engagement = { visitors: number; views: number; multi: number; avg_pages: number | null };

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const ymd = (s: string) => new Date(s).toLocaleDateString("el-GR", { day: "numeric", month: "short" });

type Channels = {
  since: string | null; total: number; untracked: number;
  channels: [string, number, number][]; sources: [string, string, number, number][];
  campaigns: [string, string | null, number, number][]; landing: [string, number, number, number][];
};

// Where visitors came from (GA4-style channels): share of visits per channel, then sources, campaigns and landing pages.
function Sources({ c }: { c: Channels }) {
  const max = Math.max(1, ...c.channels.map((x) => x[1]));
  const cr = (conv: number, n: number) => (conv ? `${conv} · ${pct(conv, n)}%` : "—");
  return (
    <section className="panel">
      <h2>Από πού ήρθαν</h2>
      <p className="meta">Επισκέψεις: το κανάλι της πρώτης σελίδας κάθε επίσκεψης (referrer, utm, διαφημίσεις). Εγγραφές: η πρώτη μη απευθείας επίσκεψη του χρήστη τις τελευταίες 30 μέρες, ακόμα κι αν γράφτηκε άλλη μέρα{c.since ? ` · καταγραφή από ${fmtDate(c.since)}` : " · η καταγραφή ξεκίνησε τώρα"}{c.untracked ? ` · ${c.untracked} παλαιότερες επισκέψεις χωρίς κανάλι` : ""}.</p>
      {c.channels.length ? <>
        <table className="adm-ch">
          <thead><tr><th>Κανάλι</th><th className="n">Επισκέψεις</th><th className="n">Εγγραφές</th></tr></thead>
          <tbody>{c.channels.map(([k, n, conv]) => (
            <tr key={k}>
              <td><span className="adm-ch-l">{channelLabel(k)}</span><span className="adm-ch-bar" style={{ width: `${(n / max) * 100}%` }} /></td>
              <td className="n"><b>{n}</b> <small>{pct(n, c.total)}%</small></td>
              <td className="n">{cr(conv, n)}</td>
            </tr>
          ))}</tbody>
        </table>
        <div className="adm-ch-grid">
          <div><h3>Πηγές</h3>
            {c.sources.length ? <ul className="adm-ch-list">{c.sources.map(([src, ch, n, conv]) => <li key={src + ch}><span>{src}<small>{channelLabel(ch)}</small></span><b>{n}</b><small>{conv ? `${conv} εγγρ.` : ""}</small></li>)}</ul> : <p className="meta">Μόνο απευθείας επισκέψεις.</p>}
          </div>
          <div><h3>Σελίδες εισόδου</h3>
            <ul className="adm-ch-list">{c.landing.map(([path, n, conv, srch]) => <li key={path}><span>{path}<small>{srch ? `${srch} από αναζήτηση` : " "}</small></span><b>{n}</b><small>{conv ? `${conv} εγγρ.` : ""}</small></li>)}</ul>
          </div>
          {c.campaigns.length ? <div><h3>Καμπάνιες (utm_campaign)</h3>
            <ul className="adm-ch-list">{c.campaigns.map(([name, src, n, conv]) => <li key={name}><span>{name}<small>{src ?? ""}</small></span><b>{n}</b><small>{conv ? `${conv} εγγρ.` : ""}</small></li>)}</ul>
          </div> : null}
        </div>
      </> : <p className="meta">Δεν υπάρχουν ακόμα επισκέψεις με κανάλι σε αυτή την περίοδο.</p>}
    </section>
  );
}

type Step = [string, number, number?];
type Phase = { name: string; icon: IconName; tone: "a" | "b" | "c"; steps: Step[] };

function Funnel({ phases }: { phases: Phase[] }) {
  let n = 0;
  return (
    <div className="st">
      {phases.map((ph, pi) => (
        <section key={ph.name} className={`st-ph t-${ph.tone}`} aria-label={`Φάση ${pi + 1}: ${ph.name}`}>
          <header className="st-h"><span className="st-ic"><Icon n={ph.icon} s={18} /></span><div><small>Φάση {pi + 1}</small><b>{ph.name}</b></div></header>
          <ol>
            {ph.steps.map(([label, v, of]) => {
              n += 1;
              const base = of !== undefined;
              const p = base ? pct(v, of!) : 100;
              const done = base ? v > 0 && v >= of! : v > 0;
              return (
                <li key={label} className={`st-s${done ? " done" : ""}${base && p < 30 ? " low" : ""}`}>
                  <span className="st-dot" style={{ ["--p" as string]: `${p}%` }} aria-hidden><span>{done ? "✓" : n}</span></span>
                  <div className="st-b">
                    <div className="st-t"><span className="st-l">{label}</span>{base ? <strong>{p}%</strong> : <strong>{v}</strong>}</div>
                    {base ? (
                      <>
                        <div className="st-bar" aria-hidden><i style={{ width: `${Math.min(100, p)}%` }} /></div>
                        <small className="st-m">{v} από {of}{p < 30 ? " · χαμηλό" : ""}</small>
                      </>
                    ) : <small className="st-m">σημείο εκκίνησης</small>}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

const PRESETS: [string, string][] = [["1", "Σήμερα"], ["7", "7 ημέρες"], ["30", "30 ημέρες"], ["90", "90 ημέρες"], ["", "Όλα"]];
const isYmd = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

export default async function Page({ searchParams }: { searchParams: Promise<{ p?: string; apo?: string; eos?: string; m?: string }> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const now = today();
  const custom = isYmd(sp.apo) || isYmd(sp.eos);
  const preset = custom ? "custom" : PRESETS.some(([k]) => k === sp.p) ? sp.p ?? "" : "";
  let from: string | null = null, to: string | null = null;
  if (custom) { from = isYmd(sp.apo) ? sp.apo! : null; to = isYmd(sp.eos) ? sp.eos! : null; if (from && to && from > to) [from, to] = [to, from]; }
  else if (preset) from = addDays(now, 1 - Number(preset));
  const rangeL = custom ? `${from ? fmtDate(from) : "αρχή"} – ${to ? fmtDate(to) : "σήμερα"}` : PRESETS.find(([k]) => k === preset)![1].replace("Όλα", "από την αρχή");
  const supabase = await createClient();
  const [{ data, error }, { data: ser }, { data: chs }, { data: eng }] = await Promise.all([
    supabase.rpc("admin_stats", { p_from: from, p_to: to }),
    supabase.rpc("admin_series", { p_from: from, p_to: to }),
    supabase.rpc("admin_channels", { p_from: from, p_to: to }),
    supabase.rpc("admin_engagement", { p_from: from, p_to: to }),
  ]);
  const metric = (METRICS.find(([k]) => k === sp.m)?.[0] ?? "v");
  const chartHref = (m: string) => {
    const q = new URLSearchParams();
    if (custom) { if (from) q.set("apo", from); if (to) q.set("eos", to); } else if (preset) q.set("p", preset);
    if (m !== "v") q.set("m", m);
    const qs = q.toString();
    return `/diaxeirisi/statistika${qs ? `?${qs}` : ""}`;
  };
  const series = ser as Series | null;
  const nowHour = series?.grain === "hour" && series.to === now
    ? Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Athens", hour: "2-digit", hourCycle: "h23" }).format(new Date())) : null;
  if (error || !data) return <><h1>Στατιστικά</h1><p className="meta">Δεν φορτώθηκαν τα στατιστικά.</p></>;
  const s = data as Stats;
  const d = s.drivers, b = s.business;
  const e = (eng ?? { visitors: 0, views: 0, multi: 0, avg_pages: null }) as Engagement;
  const num = (n: number) => n.toLocaleString("el-GR", { maximumFractionDigits: 1 });

  type Goal = { t: string; v: string; ok: boolean; warn: boolean; note: string };
  const goal = (t: string, value: number, target: number, half: number, note: string, unit = "%", show?: string): Goal =>
    ({ t, v: show ?? `${value}${unit}`, ok: value >= target, warn: value >= half, note });
  const goalGroups: [string, Goal[]][] = [
    ["Γενικά", [
      goal("Επισκέψεις → εγγραφή", pct(s.converted30, s.sessions30), 10, 5, "στόχος ≥ 10% · στην περίοδο"),
      goal("Ραντεβού", b.bookings, 10, 5, "στόχος ≥ 10 στην περίοδο", "", `${b.bookings} / 10`),
      b.bookings ? goal("Ολοκληρώθηκαν ραντεβού", pct(b.completed, b.bookings), 70, 50, `στόχος ≥ 70% · ${b.no_show} δεν ήρθαν`)
        : { t: "Ολοκληρώθηκαν ραντεβού", v: "—", ok: false, warn: true, note: "κανένα ραντεβού ακόμα" },
    ]],
    ["Χρήστες", [
      goal("Εγγραφές οδηγών", d.signed, 30, 15, "στόχος 30 πραγματικοί οδηγοί", "", `${d.signed} / 30`),
      goal("Έβαλαν αυτοκίνητο", pct(d.car, d.signed), 70, 50, "στόχος ≥ 70%"),
      goal("Μέσο σκορ φακέλου", d.avg_score ?? 0, 60, 40, "στόχος ≥ 60", ""),
      goal("ΚΤΕΟ & ασφάλεια", pct(d.kteo_ins, d.car), 50, 30, "στόχος ≥ 50% των αυτοκινήτων"),
      goal("Έγραψαν εργασία", pct(d.job, d.signed), 30, 15, "στόχος ≥ 30%"),
      d.old_enough ? goal("Επέστρεψαν σε 30 μέρες", pct(d.back30, d.old_enough), 40, 20, `στόχος ≥ 40% · από ${d.old_enough} με 30+ μέρες`)
        : { t: "Επέστρεψαν σε 30 μέρες", v: "—", ok: false, warn: true, note: "κανείς δεν έχει 30 μέρες ακόμα" },
    ]],
    ["Επιχειρήσεις", [
      goal("Ενεργές επιχειρήσεις", b.active_total, 10, 5, "στόχος 10 ενεργές σελίδες", "", `${b.active_total} / 10`),
      b.active ? goal("Με υπηρεσίες και τιμές", pct(b.services, b.active), 70, 40, "στόχος ≥ 70% των νέων ενεργών")
        : { t: "Με υπηρεσίες και τιμές", v: "—", ok: false, warn: true, note: "καμία νέα ενεργή στην περίοδο" },
      b.views ? goal("Προβολές → επαφή", pct(b.contacts, b.views), 5, 2, `στόχος ≥ 5% · ${b.views} προβολές`)
        : { t: "Προβολές → επαφή", v: "—", ok: false, warn: true, note: "καμία προβολή στην περίοδο" },
      b.completed ? goal("Κριτικές μετά από ραντεβού", pct(b.reviews, b.completed), 30, 15, "στόχος ≥ 30% των ολοκληρωμένων")
        : { t: "Κριτικές μετά από ραντεβού", v: "—", ok: false, warn: true, note: "κανένα ολοκληρωμένο ραντεβού ακόμα" },
    ]],
  ];
  const weeks = Math.max(0, ...s.cohorts.map((c) => c.ret?.length ?? 0));

  return (
    <>
      <h1>Στατιστικά</h1>
      <div className="adm-range">
        <div className="chips crm-chips" role="group" aria-label="Περίοδος">
          {PRESETS.map(([k, l]) => <Link key={k} href={k ? `/diaxeirisi/statistika?p=${k}` : "/diaxeirisi/statistika"} className={`chip${preset === k ? " on" : ""}`}>{l}</Link>)}
          {custom ? <span className="chip on">{rangeL}</span> : null}
        </div>
        <details className="adm-cust" open={custom}>
          <summary>Άλλες ημερομηνίες</summary>
          <form action="/diaxeirisi/statistika" className="adm-cust-f">
            <div><label htmlFor="apo">Από</label><DateInput id="apo" name="apo" defaultValue={from ?? ""} max={now} /></div>
            <div><label htmlFor="eos">Έως</label><DateInput id="eos" name="eos" defaultValue={to ?? (custom ? now : "")} max={now} /></div>
            <button className="btn sm">Εφαρμογή</button>
          </form>
        </details>
      </div>
      <p className="meta">Περίοδος: <b>{rangeL}</b> · Ζωντανά, χωρίς δοκιμαστικούς λογαριασμούς και χωρίς τις επισκέψεις της ομάδας · ενημέρωση {s.at}{s.visits_since ? ` · επισκέψεις από ${s.visits_since.slice(0, 10)}` : ""}</p>

      <div className="crm-kpis">
        <div className="crm-kpi"><b>{s.sessions30}</b><span>επισκέπτες</span><small>{rangeL}</small></div>
        <div className="crm-kpi"><b>{d.signed}</b><span>νέοι οδηγοί</span><small>{d.total} συνολικά · +{d.signed7} σε 7 μέρες</small></div>
        <div className="crm-kpi"><b>{b.active}</b><span>νέες επιχειρήσεις</span><small>{b.active_total} ενεργές · {b.pending_total} προς έγκριση</small></div>
        <div className="crm-kpi"><b>{b.bookings}</b><span>ραντεβού</span><small>{b.completed} ολοκληρώθηκαν</small></div>
        <div className="crm-kpi"><b>{e.multi} <small>({pct(e.multi, e.visitors)}%)</small></b><span>είδαν πάνω από 1 σελίδα</span><small>από {e.visitors} επισκέπτες</small></div>
        <div className="crm-kpi"><b>{e.avg_pages != null ? num(e.avg_pages) : "—"}</b><span>σελίδες ανά επισκέπτη</span><small>{e.views} προβολές σελίδων / {e.visitors} επισκέπτες</small></div>
      </div>

      {series ? <AdminChart data={series} metric={metric} href={chartHref} nowHour={nowHour} /> : null}

      {chs ? <Sources c={chs as Channels} /> : null}

      <section className="panel">
        <h2>Στόχοι επικύρωσης</h2>
        {goalGroups.map(([title, gs]) => (
          <div key={title} className="adm-gsec">
            <h3>{title} <small>{gs.filter((g) => g.ok).length}/{gs.length} πετυχαίνουν</small></h3>
            <ul className="adm-goals">
              {gs.map((g) => {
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
          </div>
        ))}
        <p className="meta">Οι υπόλοιποι στόχοι (συνεντεύξεις, πληρωμή) σημειώνονται χειροκίνητα στο PM.</p>
      </section>

      <section className="panel">
        <h2>Πορεία οδηγών</h2>
        <p className="meta">Οι οδηγοί που γράφτηκαν στην περίοδο· η πρόοδός τους μετριέται μέχρι σήμερα.</p>
        <Funnel phases={[
          { name: "Απόκτηση", icon: "globe", tone: "a", steps: [["Επισκέπτες", s.sessions30], ["Εγγράφηκαν από επίσκεψη", s.converted30, s.sessions30]] },
          { name: "Ενεργοποίηση", icon: "car", tone: "b", steps: [["Νέοι οδηγοί", d.signed], ["Έβαλαν αυτοκίνητο", d.car, d.signed], ["Σκορ ≥ 60", d.score60, d.car], ["ΚΤΕΟ & ασφάλεια", d.kteo_ins, d.car]] },
          { name: "Χρήση", icon: "wrench", tone: "c", steps: [["Έγραψαν εργασία", d.job, d.signed], ["Έκλεισαν ραντεβού", d.booking, d.signed], ["Ξαναμπήκαν", d.came_back, d.signed]] },
        ]} />
      </section>

      <section className="panel">
        <h2>Πορεία επιχειρήσεων</h2>
        <p className="meta">Προφίλ: όσες γράφτηκαν στην περίοδο. Ζήτηση και αποτέλεσμα: όλες οι επιχειρήσεις, ό,τι έγινε στην περίοδο{from ? ` (προβολές και επαφές ανά ημέρα μετρώνται ${s.events_since ? `από ${s.events_since}` : "από σήμερα"})` : ""}.</p>
        <Funnel phases={[
          { name: "Προφίλ", icon: "store", tone: "a", steps: [["Εγγράφηκαν", b.signed], ["Ενεργές", b.active, b.signed], ["Με υπηρεσίες", b.services, b.active], ["Με λογότυπο", b.logo, b.active]] },
          { name: "Ζήτηση", icon: "search", tone: "b", steps: [["Προβολές σελίδων", b.views], ["Επαφές (κλήση/οδηγίες)", b.contacts, b.views], ["Ραντεβού", b.bookings, b.views]] },
          { name: "Αποτέλεσμα", icon: "star", tone: "c", steps: [["Ολοκληρώθηκαν", b.completed, b.bookings], ["Κριτικές", b.reviews, b.completed]] },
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
