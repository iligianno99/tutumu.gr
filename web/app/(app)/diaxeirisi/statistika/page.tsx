import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import type { AdminUser } from "@/lib/adminUsers";
import BrandBadge from "@/components/BrandBadge";
import Icon, { type IconName } from "@/components/Icon";
import DateInput from "@/components/DateInput";
import AdminChart, { type Series } from "@/components/AdminChart";
import { Kpi, NorthStar, ActiveDrivers, pct, ymd, type Growth, type Activity } from "../growth";
import { today, fmtDate } from "@/lib/cars";
import { addDays } from "@/lib/bookings";
import { channelLabel } from "@/lib/channels";
import SourceIcon from "@/components/SourceIcon";
import { NEEDS } from "@/lib/needs";
import { revenueStreams, type Readiness } from "@/lib/revenue";
import "../../garage.css";
import "../../epixeirisi/biz.css";
import Ads, { type AdsData } from "./Ads";
import Social from "./Social";
import BizNeeds from "./BizNeeds";
import { Suspense } from "react";
import { metaCapiOn } from "@/lib/metaCapi";
import "../admin.css";

export const metadata: Metadata = { title: "Στατιστικά" };

type Stats = {
  at: string; sessions30: number; converted30: number; views30: number; visits_since: string | null; events_since: string | null;
  drivers: Record<string, number>; business: Record<string, number>;
  cohorts: { w: string; n: number; ret: number[] | null }[];
};

// Visitors who saw more than one page and pages per visitor (admin_engagement; staff sessions are left out everywhere).
type Engagement = { visitors: number; views: number; multi: number; avg_pages: number | null };

type Channels = {
  since: string | null; total: number; untracked: number;
  channels: [string, number, number][]; sources: [string, string, number, number][];
  campaigns: [string, string | null, number, number][]; landing: [string, number, number, number][];
};

// Welcome series for new drivers (admin_welcome_stats): per email, sent → button → did the step it asks for
// within 3 days → came back to the app within 3 days. The last two count only emails sent 3+ days ago.
type Welcome = {
  since: string | null; drivers: number; drivers_ripe: number; drivers_did: number;
  rows: { tpl: string; label: string; emoji: string; sent: number; emailed: number; clicked: number; ripe: number; did: number; back: number }[];
};
function WelcomeSeries({ w }: { w: Welcome }) {
  const cell = (v: number, of: number) => of ? <><b>{pct(v, of)}%</b> <small>{v}/{of}</small></> : <span className="meta">—</span>;
  return (
    <section className="panel jump-t re-c" id="kalosorisma">
      <h2>Σειρά email νέων οδηγών</h2>
      <p className="meta">Τα 5 email των πρώτων 3 εβδομάδων (Μηνύματα → Κείμενα, «Νέος οδηγός»). Κάθε email φεύγει μόνο αν λείπει αυτό που ζητάει. «Έκαναν το βήμα»: έβαλαν μέσα σε 3 μέρες αυτό που ζητούσε το email (π.χ. ΚΤΕΟ ή ασφάλεια, εργασία). Το βήμα και η επιστροφή μετράνε μόνο για email που στάλθηκαν πριν από 3+ μέρες.</p>
      {w.drivers ? (<>
        <div className="coh-sum">
          <div><b>{w.drivers}</b><small>οδηγοί πήραν email{w.since ? ` από ${fmtDate(w.since.slice(0, 10))}` : ""}</small></div>
          <div><b>{w.drivers_ripe ? `${pct(w.drivers_did, w.drivers_ripe)}%` : "—"}</b><small>έκαναν τουλάχιστον ένα βήμα ({w.drivers_did}/{w.drivers_ripe})</small></div>
        </div>
        <ul className="re-kinds ws-cards">{w.rows.map((r) => (
          <li key={r.tpl}>
            <div className="re-k-t"><b>{r.emoji} {r.label.replace(/^Νέος οδηγός\s*/, "")}</b><span>{r.sent} {r.sent === 1 ? "στάλθηκε" : "στάλθηκαν"}{r.sent !== r.emailed ? ` · ${r.emailed} με email` : ""}</span></div>
            {([["link", "Πάτησαν το κουμπί", r.clicked, r.emailed], ["check", "Έκαναν το βήμα σε 3 μέρες", r.did, r.ripe], ["redo", "Ξαναμπήκαν σε 3 μέρες", r.back, r.ripe]] as [IconName, string, number, number][]).map(([ic, l, v, of]) => (
              <div key={l} className="ws-m">
                <span className="re-l"><Icon n={ic} s={14} /> {l}</span>
                <span>{of ? <><strong>{pct(v, of)}%</strong> <small>{v}/{of}</small></> : <small>{r.sent ? "μετράει σε 3 μέρες" : "—"}</small>}</span>
                <span className="re-bar" aria-hidden><i style={{ width: `${of ? Math.max(pct(v, of), v ? 4 : 0) : 0}%` }} /></span>
              </div>
            ))}
          </li>
        ))}</ul>
      </>) : <p className="meta">Δεν έχει σταλεί ακόμα κανένα email της σειράς. Το πρώτο φεύγει στις 31/12, 10:10.</p>}
    </section>
  );
}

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
              <td><span className="adm-ch-l"><SourceIcon channel={k} /> {channelLabel(k)}</span><span className="adm-ch-bar" style={{ width: `${(n / max) * 100}%` }} /></td>
              <td className="n"><b>{n}</b> <small>{pct(n, c.total)}%</small></td>
              <td className="n">{cr(conv, n)}</td>
            </tr>
          ))}</tbody>
        </table>
        <div className="adm-ch-grid">
          <div><h3>Πηγές</h3>
            {c.sources.length ? <ul className="adm-ch-list">{c.sources.map(([src, ch, n, conv]) => <li key={src + ch} className="ic"><SourceIcon source={ch === "friend" || ch === "invite" ? null : src} channel={ch} /><span>{src}<small>{channelLabel(ch)}</small></span><b>{n}</b><small>{conv ? `${conv} εγγρ.` : ""}</small></li>)}</ul> : <p className="meta">Μόνο απευθείας επισκέψεις.</p>}
          </div>
          <div><h3>Σελίδες εισόδου</h3>
            <ul className="adm-ch-list">{c.landing.map(([path, n, conv, srch]) => <li key={path}><span>{path}<small>{srch ? `${srch} από αναζήτηση` : " "}</small></span><b>{n}</b><small>{conv ? `${conv} εγγρ.` : ""}</small></li>)}</ul>
          </div>
          {c.campaigns.length ? <div><h3>Καμπάνιες (utm_campaign)</h3>
            <ul className="adm-ch-list">{c.campaigns.map(([name, src, n, conv]) => <li key={name} className="ic"><SourceIcon source={src} channel="other" /><span>{name}<small>{src ?? ""}</small></span><b>{n}</b><small>{conv ? `${conv} εγγρ.` : ""}</small></li>)}</ul>
          </div> : null}
        </div>
      </> : <p className="meta">Δεν υπάρχουν ακόμα επισκέψεις με κανάλι σε αυτή την περίοδο.</p>}
    </section>
  );
}

type Step = [string, number, number?];
type Phase = { name: string; icon: IconName; tone: "a" | "b" | "c"; steps: Step[]; tag?: string };

function Funnel({ phases }: { phases: Phase[] }) {
  let n = 0;
  return (
    <div className="st">
      {phases.map((ph, pi) => (n = ph.tag ? 0 : n,
        <section key={ph.name} className={`st-ph t-${ph.tone}`} aria-label={`Φάση ${pi + 1}: ${ph.name}`}>
          <header className="st-h"><span className="st-ic"><Icon n={ph.icon} s={18} /></span><div><small>{ph.tag ?? `Φάση ${pi + 1}`}</small><b>{ph.name}</b></div></header>
          <ol>
            {ph.steps.map(([label, v, of]) => {
              n += 1;
              const base = of !== undefined, none = base && !of;
              const p = base ? pct(v, of!) : 100;
              const done = base ? v > 0 && v >= of! : v > 0;
              return (
                <li key={label} className={`st-s${done ? " done" : ""}${base && !none && p < 30 ? " low" : ""}`}>
                  <span className="st-dot" style={{ ["--p" as string]: `${p}%` }} aria-hidden><span>{done ? "✓" : n}</span></span>
                  <div className="st-b">
                    <div className="st-t"><span className="st-l">{label}</span>{base ? <strong>{none ? "—" : `${p}%`}</strong> : <strong>{v}</strong>}</div>
                    {base ? (
                      <>
                        <div className="st-bar" aria-hidden><i style={{ width: `${Math.min(100, p)}%` }} /></div>
                        <small className="st-m">{none ? "τίποτα ακόμα" : `${v} από ${of}${p < 30 ? " · χαμηλό" : ""}`}</small>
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

export default async function Page({ searchParams }: { searchParams: Promise<{ p?: string; apo?: string; eos?: string; m?: string; adserr?: string; adsok?: string; adsmsg?: string; ttok?: string; tterr?: string }> }) {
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
  type RefRow = { business_id: string; business: string; slug: string; kind: string; user_id: string; name: string; signed_at: string; counted: boolean; why: string | null };
  const refRows = ((await supabase.rpc("admin_referrals")).data ?? []) as RefRow[];
  const brands = ((await supabase.rpc("admin_brands")).data ?? []) as { brand: string; cars: number; drivers: number; models: [string, number][] }[];
  const needs = ((await supabase.rpc("admin_need_tags")).data ?? []) as { tag: string; cars: number; drivers: number; opt_in: number }[];
  const welcome = ((await supabase.rpc("admin_welcome_stats")).data ?? null) as Welcome | null;
  const brandCars = brands.reduce((a, b) => a + b.cars, 0), brandMax = Math.max(1, ...brands.map((b) => b.cars));
  const refMap = new Map<string, { id: string; name: string; slug: string; d: number; b: number; no: number; rows: RefRow[] }>();
  for (const r of refRows) {
    const x = refMap.get(r.business_id) ?? { id: r.business_id, name: r.business, slug: r.slug, d: 0, b: 0, no: 0, rows: [] };
    if (!r.counted) x.no++; else if (r.kind === "driver") x.d++; else x.b++;
    x.rows.push(r); refMap.set(r.business_id, x);
  }
  const refByBiz = [...refMap.values()].sort((a, z) => z.d + z.b * 5 - (a.d + a.b * 5));
  const ymdGr = (ts: string) => new Intl.DateTimeFormat("el-GR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Athens" }).format(new Date(ts));
  const [{ data, error }, { data: ser }, { data: chs }, { data: eng }, { data: gr }, { data: ac }, { data: rv }, { data: au }, { data: jb }, { data: bu }, { data: dt }] = await Promise.all([
    supabase.rpc("admin_stats", { p_from: from, p_to: to }),
    supabase.rpc("admin_series", { p_from: from, p_to: to }),
    supabase.rpc("admin_channels", { p_from: from, p_to: to }),
    supabase.rpc("admin_engagement", { p_from: from, p_to: to }),
    supabase.rpc("admin_growth", { p_from: from, p_to: to }),
    supabase.rpc("admin_activity", { p_from: from, p_to: to }),
    supabase.rpc("admin_revenue_readiness"),
    supabase.rpc("admin_users"),
    supabase.rpc("admin_jobs", { p_from: from, p_to: to }),
    supabase.rpc("admin_biz_usage"),
    supabase.rpc("admin_drivers_dated", { p_from: from, p_to: to }),
  ]);
  // Do due reminders lead to action (migration 144): within 14 days a date of that car, a booking or a job.
  const [{ data: effD }, { data: adsD }] = await Promise.all([
    supabase.rpc("admin_reminder_effect", { p_from: from, p_to: to }),
    supabase.rpc("admin_ads", { p_from: from, p_to: to }), // paid campaigns, spend and Meta CAPI (migration 145)
  ]);
  const eff = (effD ?? null) as Effect | null;
  const ads = (adsD ?? null) as AdsData | null;
  const dated = (dt ?? { with_car: 0, dated: 0 }) as { with_car: number; dated: number };
  // Business usage to date (migration 92): sign-up → first job/booking, active in 7/30 days, customers with an account vs invitations.
  const use = (bu ?? null) as null | (Record<"n" | "used" | "used_7d" | "waiting_7d" | "active_7" | "active_30" | "work_7" | "cust_app" | "cust_inv" | "inv_claimed" | "with_customers", number> & { days_median: number | null; days_avg: number | null });
  const daysL = (d: number | null) => (d === null ? "—" : d < 1 ? "την ίδια μέρα με την εγγραφή" : `${Math.round(d)} ${Math.round(d) === 1 ? "μέρα" : "μέρες"} μετά την εγγραφή`);
  // Jobs can be entered without a booking: who entered them and how many are tied to a booking or a business (migration 91).
  const jobs = (jb ?? null) as null | Record<"total" | "by_driver" | "by_business" | "with_booking" | "business_no_booking" | "driver_with_business" | "driver_alone" | "for_invite" | "with_cost" | "with_km" | "backdated" | "with_review" | "drivers" | "businesses", number>;
  // Page onboarding of real businesses (almost all get approved, so this matters more than the approval queue):
  // average of the 7 checklist items (biz_complete, bizChecklist) and how many reached 100%.
  const bizU = ((au ?? []) as AdminUser[]).filter((u) => u.role === "business" && !u.test && !/\(test\)/i.test(u.business ?? "") && u.business_status !== "rejected");
  const onb = { n: bizU.length, full: bizU.filter((u) => u.biz_complete >= 100).length, avg: bizU.length ? Math.round(bizU.reduce((a, u) => a + Number(u.biz_complete || 0), 0) / bizU.length) : 0 };
  const series = ser as Series | null;
  // «Σύσταση φίλου»: the source is a ref code; show only the name of who shared the link (owner 01/01/2027: no codes).
  const ch = chs as Channels | null;
  if (ch) await Promise.all(ch.sources.map(async (x) => {
    if (x[1] !== "friend" || !x[0]) return;
    const { data: who } = await supabase.rpc("ref_owner", { p_code: x[0] });
    if (who) x[0] = String(who);
  }));
  const nowHour = series?.grain === "hour" && series.to === now
    ? Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Athens", hour: "2-digit", hourCycle: "h23" }).format(new Date())) : null;
  if (error || !data) return <><h1>Στατιστικά</h1><p className="meta">Δεν φορτώθηκαν τα στατιστικά.</p></>;
  const s = data as Stats;
  const d = s.drivers, b = s.business;
  const g = gr as Growth | null;
  const act = ac as Activity | null;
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
      goal("Μέση συμπλήρωση αυτοκινήτου", d.avg_score ?? 0, 60, 40, "στόχος ≥ 60% · το «Το όχημα είναι στο X%» του γκαράζ"),
      goal("Έβαλαν τουλάχιστον 1 ημερομηνία", pct(dated.dated, dated.with_car), 50, 30, `στόχος ≥ 50% των οδηγών με αυτοκίνητο · ${dated.dated} από ${dated.with_car}`),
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
  // cohorts start at the first week with sign-ups; columns only as far as any week can be measured
  const firstCoh = s.cohorts.findIndex((c) => c.n > 0);
  const cohorts = firstCoh < 0 ? [] : s.cohorts.slice(firstCoh);
  const weeks = Math.max(0, ...cohorts.map((c) => (c.n ? c.ret?.length ?? 0 : 0)));
  const avgRet = Array.from({ length: weeks }, (_, i) => {
    const had = cohorts.filter((c) => c.n && c.ret?.[i] !== undefined);
    const n = had.reduce((a, c) => a + c.n, 0);
    return n ? pct(had.reduce((a, c) => a + (c.ret?.[i] ?? 0), 0), n) : null;
  });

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

      <nav className="jump" aria-label="Μετάβαση σε ενότητα">
        {([["synopsi", "Σύνοψη", "gauge"], ["g-anaptyxi", "Επισκεψιμότητα", "chart"], ["social", "Social", "share"], ["diafimiseis", "Διαφημίσεις", "megaphone"], ["g-odigoi", "Οδηγοί", "car"], ["g-epix", "Επιχειρήσεις", "store"], ["g-business", "Business Validation", "euro"]] as const)
          .map(([id, l, ic]) => <a key={id} href={`#${id}`}><Icon n={ic} s={16} /> {l}</a>)}
      </nav>

      <div className="kp-wrap jump-t" id="synopsi">
        <section aria-labelledby="kp-site"><h2 id="kp-site" className="kp-h"><Icon n="globe" s={16} /> Site</h2>
          <div className="kp">
            <Kpi icon="globe" tone="v" label="Επισκέπτες" value={s.sessions30} sub={!from && s.visits_since ? `από την αρχή, ${s.visits_since}` : rangeL} />
            <Kpi icon="spark" tone="v" label="Είδαν 2+ σελίδες" value={e.multi} pctOf={[e.multi, e.visitors]} sub={`από ${e.visitors} επισκέπτες`} />
            <Kpi icon="book" tone="v" label="Σελίδες ανά επισκέπτη" value={e.avg_pages != null ? num(e.avg_pages) : "—"} sub={`${e.views} προβολές σελίδων`} />
            <Kpi icon="userplus" tone="v" label="Επισκέπτης → εγγραφή" value={s.sessions30 ? `${pct(s.converted30, s.sessions30)}%` : "—"} sub={`${s.converted30} εγγραφές από επίσκεψη`} />
          </div>
        </section>
        <section aria-labelledby="kp-drv"><h2 id="kp-drv" className="kp-h"><Icon n="car" s={16} /> Οδηγοί</h2>
          <div className="kp">
            <Kpi icon="car" tone="s" label="Νέοι οδηγοί" value={d.signed} sub={`${d.total} συνολικά · +${d.signed7} σε 7 μέρες`} />
            <Kpi icon="users" tone="s" label="Ενεργοί αυτή την εβδομάδα" value={act ? act.wau : "—"} sub={act ? `${act.mau} σε 30 μέρες` : "χωρίς δεδομένα"} />
            <Kpi icon="check" tone="s" label="Έβαλαν αυτοκίνητο" value={d.car} pctOf={d.signed ? [d.car, d.signed] : undefined} sub={`από ${d.signed} νέους`} />
            <Kpi icon="bell" tone="s" label="Γύρισαν από υπενθύμιση" value={g ? g.reminders.back3 : "—"} pctOf={g && g.reminders.sent ? [g.reminders.back3, g.reminders.sent] : undefined} sub={g ? `${g.reminders.sent} υπενθυμίσεις στάλθηκαν` : "χωρίς δεδομένα"} />
          </div>
        </section>
        <section aria-labelledby="kp-biz"><h2 id="kp-biz" className="kp-h"><Icon n="store" s={16} /> Επιχειρήσεις</h2>
          <div className="kp">
            <Kpi icon="store" tone="pv" label="Νέες επιχειρήσεις" value={b.active} sub={`${b.signed} εγγράφηκαν στην περίοδο`} />
            <Kpi icon="badge" tone="pv" label="Ενεργές" value={b.active_total} sub={b.pending_total ? `σελίδες στον κατάλογο · ${b.pending_total} προς έγκριση →` : "σελίδες στον κατάλογο"} href={b.pending_total ? "/diaxeirisi/epixeiriseis?k=pending" : undefined} alert={b.pending_total > 0} />
            <Kpi icon="gauge" tone="pv" label="Έκαναν onboarding" value={`${onb.full}/${onb.n}`} pctOf={onb.n ? [onb.full, onb.n] : undefined} sub={onb.n ? `σελίδα 100% (και τα 7 βήματα) · μέσος όρος ${onb.avg}%${onb.full < onb.n ? " · δες ποιες λείπουν →" : ""}` : "καμία επιχείρηση ακόμα"} href={onb.full < onb.n ? "/diaxeirisi/xristes?rolos=business&plir=lt100" : undefined} />
            <Kpi icon="mail" tone="pv" label="Προσκλήσεις σε πελάτες" value={g ? g.invites.created : "—"} pctOf={g && g.invites.created ? [g.invites.claimed, g.invites.created] : undefined} pctLabel="αποδοχή" sub={g ? `${g.invites.claimed} αποδέχτηκαν` : "χωρίς δεδομένα"} />
          </div>
        </section>
        {use ? (
          <section aria-labelledby="kp-bu"><h2 id="kp-bu" className="kp-h"><Icon n="gauge" s={16} /> Χρήση από επιχειρήσεις</h2>
            <div className="kp">
              <Kpi icon="flag" tone="pv" label="Ξεκίνησαν να το χρησιμοποιούν" value={`${use.used}/${use.n}`} pctOf={[use.used, use.n]} sub={use.used ? `Πρώτη εργασία ή ραντεβού συνήθως ${daysL(use.days_median)} · ${use.used_7d} ξεκίνησαν την πρώτη εβδομάδα` : "καμία ακόμα"} />
              <Kpi icon="clock" tone="pv" label="Χωρίς χρήση πάνω από 7 μέρες" value={use.waiting_7d} sub={use.waiting_7d ? "Πάτα για την υγεία πελατών →" : "καμία δεν περιμένει"} href={use.waiting_7d ? "/diaxeirisi/leads?v=ygeia" : undefined} alert={use.waiting_7d > 0} />
              <Kpi icon="users" tone="pv" label="Ενεργές αυτή την εβδομάδα" value={use.active_7} pctOf={[use.active_7, use.n]} sub={`μπήκαν στο Tutumu ή πέρασαν εργασία ή ραντεβού · ${use.work_7} με εργασία ή ραντεβού · ${use.active_30} τις τελευταίες 30 μέρες`} />
              <Kpi icon="userplus" tone="pv" label="Πελάτες επιχειρήσεων" value={use.cust_app + use.cust_inv} sub={`${use.cust_app} με λογαριασμό · ${use.cust_inv} προσκλήσεις (${use.inv_claimed} αποδέχτηκαν) · σε ${use.with_customers} επιχειρήσεις`} />
            </div>
          </section>
        ) : null}
        <section aria-labelledby="kp-bk"><h2 id="kp-bk" className="kp-h"><Icon n="cal" s={16} /> Ραντεβού</h2>
          <div className="kp">
            <Kpi icon="cal" tone="b" label="Ραντεβού" value={b.bookings} sub="σύνολο στην περίοδο, χωρίς τα ακυρωμένα" />
            <Kpi icon="store" tone="b" label="Από επιχειρήσεις" value={b.bookings - b.bookings_driver} pctOf={b.bookings ? [b.bookings - b.bookings_driver, b.bookings] : undefined} sub="τα πέρασε η ίδια η επιχείρηση" />
            <Kpi icon="car" tone="b" label="Από οδηγούς" value={b.bookings_driver} pctOf={b.bookings ? [b.bookings_driver, b.bookings] : undefined} sub="κλείστηκαν από οδηγούς στο Tutumu" />
            <Kpi icon="check" tone="b" label="Ολοκληρώθηκαν" value={b.completed} pctOf={b.bookings ? [b.completed, b.bookings] : undefined} sub={`από ${b.bookings} ραντεβού · ${b.no_show} δεν ήρθαν`} />
          </div>
        </section>
        {jobs ? (
          <section aria-labelledby="kp-jb"><h2 id="kp-jb" className="kp-h"><Icon n="wrench" s={16} /> Εργασίες</h2>
            <div className="kp">
              <Kpi icon="wrench" tone="s" label="Εργασίες" value={jobs.total} sub={`${jobs.with_booking} από ραντεβού · ${jobs.total - jobs.with_booking} χωρίς ραντεβού`} />
              <Kpi icon="store" tone="s" label="Από επιχειρήσεις" value={jobs.by_business} pctOf={[jobs.by_business, jobs.total]} sub={`${jobs.businesses} επιχειρήσεις · ${jobs.business_no_booking} χωρίς ραντεβού${jobs.for_invite ? ` · ${jobs.for_invite} σε πελάτες χωρίς λογαριασμό` : ""}`} />
              <Kpi icon="car" tone="s" label="Από οδηγούς" value={jobs.by_driver} pctOf={[jobs.by_driver, jobs.total]} sub={`${jobs.drivers} οδηγοί · ${jobs.driver_with_business} σε επιχείρηση του Tutumu · ${jobs.backdated} ιστορικό`} />
              <Kpi icon="star" tone="s" label="Με κριτική" value={jobs.with_review} pctOf={jobs.by_business ? [jobs.with_review, jobs.by_business] : undefined} sub={jobs.by_business ? `από ${jobs.by_business} εργασίες επιχειρήσεων (μόνο αυτές παίρνουν κριτική)` : "κριτική παίρνουν μόνο οι εργασίες επιχειρήσεων"} />
            </div>
          </section>
        ) : null}
      </div>
      <h2 className="grp jump-t" id="g-anaptyxi"><Icon n="chart" s={20} /> Ανάλυση επισκεψιμότητας <small>επισκέψεις, εγγραφές και από πού ήρθαν</small></h2>
      {series ? <div id="grafima" className="jump-t"><AdminChart data={series} nowHour={nowHour} /></div> : null}
      {ch ? <div id="piges" className="jump-t"><Sources c={ch} /></div> : null}
      <div id="social" className="jump-t"><Suspense fallback={<section className="panel"><h2>Social</h2><p className="meta">Φόρτωση από τη Meta…</p></section>}>
        <Social camp={Object.fromEntries((ch?.campaigns ?? []).reduce((m, [name, , n, conv]) => m.set(name, { n: (m.get(name)?.n ?? 0) + n, conv: (m.get(name)?.conv ?? 0) + conv }), new Map<string, { n: number; conv: number }>()))} ttMsg={sp.ttok ? "ok" : sp.tterr ?? null} />
      </Suspense></div>
      {ads ? <div id="diafimiseis" className="jump-t"><Ads d={ads} capiOn={metaCapiOn()} err={sp.adserr} ok={sp.adsok} msg={sp.adsmsg} today={now} /></div> : null}
      <h2 className="grp jump-t" id="g-odigoi"><Icon n="car" s={20} /> Οδηγοί <small>χρήση, υπενθυμίσεις και επιστροφή</small></h2>
      {g ? <div id="north-star" className="jump-t"><NorthStar g={g} /></div> : null}
      {ac ? <div id="energoi" className="jump-t"><ActiveDrivers a={ac as Activity} /></div> : null}
      {g ? <section className="panel jump-t" id="ypenthymiseis">
        <h2>Υπενθυμίσεις και προσκλήσεις</h2>
        <p className="meta"><b>Υπενθυμίσεις:</b> email λήξης που στάλθηκαν στην περίοδο → πάτησαν το κουμπί → μπήκαν συνδεδεμένοι έως 3 μέρες μετά (καταγραφή από {g.reminders.days_since ? fmtDate(g.reminders.days_since) : "σήμερα"}). <b>Προσκλήσεις:</b> όσες έφτιαξαν οι επιχειρήσεις για πελάτες χωρίς λογαριασμό· «Ενεργοί» = αποδέχτηκαν και παίρνουν υπενθυμίσεις.</p>
        <Funnel phases={[
          { name: "Υπενθυμίσεις", tag: "Επιστροφή οδηγών", icon: "bell", tone: "a", steps: [["Στάλθηκαν", g.reminders.sent], ["Πάτησαν το κουμπί", g.reminders.clicked, g.reminders.sent], ["Μπήκαν σε 3 μέρες", g.reminders.back3, g.reminders.sent]] },
          { name: "Προσκλήσεις", tag: "Οδηγοί από επιχειρήσεις", icon: "users", tone: "b", steps: [["Δημιουργήθηκαν", g.invites.created], ["Στάλθηκαν με email", g.invites.emailed, g.invites.created], ["Αποδέχτηκαν", g.invites.claimed, g.invites.created], ["Ενεργοί", g.invites.active, g.invites.claimed]] },
        ]} />
        {g.invites.by_business.length ? (
          <div className="adm-coh-w">
            <table className="adm-coh">
              <thead><tr><th>Επιχείρηση</th><th className="n">Προσκλ.</th><th className="n">Email</th><th className="n">Αποδοχή</th><th className="n">Ενεργοί</th></tr></thead>
              <tbody>{g.invites.by_business.map((x) => (
                <tr key={x.slug}><td><Link href={`/epixeiriseis/${x.slug}`}>{x.name}</Link></td><td className="n">{x.created}</td><td className="n">{x.emailed}</td>
                  <td className="n">{x.claimed} <small>({pct(x.claimed, x.created)}%)</small></td><td className="n">{x.active}</td></tr>
              ))}</tbody>
            </table>
          </div>
        ) : null}
      </section> : null}
      {eff ? <ReminderEffect e={eff} /> : null}
      <section className="panel jump-t" id="odigoi">
        <h2>Πορεία οδηγών</h2>
        <p className="meta">Οι οδηγοί που γράφτηκαν στην περίοδο· η πρόοδός τους μετριέται μέχρι σήμερα.</p>
        <Funnel phases={[
          { name: "Απόκτηση", icon: "globe", tone: "a", steps: [["Επισκέπτες", s.sessions30], ["Εγγράφηκαν από επίσκεψη", s.converted30, s.sessions30]] },
          { name: "Ενεργοποίηση", icon: "car", tone: "b", steps: [["Νέοι οδηγοί", d.signed], ["Έβαλαν αυτοκίνητο", d.car, d.signed], ["Σκορ ≥ 60", d.score60, d.car], ["ΚΤΕΟ & ασφάλεια", d.kteo_ins, d.car]] },
          { name: "Χρήση", icon: "wrench", tone: "c", steps: [["Έγραψαν εργασία", d.job, d.signed], ["Έκλεισαν ραντεβού", d.booking, d.signed], ["Ξαναμπήκαν", d.came_back, d.signed]] },
        ]} />
      </section>
      <section className="panel jump-t" id="anagkes">
        <h2>Ανάγκες οδηγών (στόχευση)</h2>
        <p className="meta">Πραγματικοί οδηγοί σήμερα. «Δέχονται προσφορές»: όσοι θα λάβουν το μελλοντικό «Email σε οδηγούς» (ανοίγει από 50+ οδηγούς ανά περιοχή).</p>
        <ul className="nd">{NEEDS.map((n) => { const r = needs.find((x) => x.tag === n.k); const d = r?.drivers ?? 0; const [t, when] = NEED_ADMIN[n.k] ?? [n.short, ""]; return (
          <li key={n.k} className={d ? "" : "zero"}>
            <span className="nd-ic" aria-hidden><Icon n={n.icon} s={20} /></span>
            <div className="nd-t"><b>{t}</b><small>{when}</small></div>
            <div className="nd-n"><strong>{d}</strong><small>{d === 1 ? "οδηγός" : "οδηγοί"}</small></div>
            <div className="nd-m"><span><Icon n="car" s={14} /> {r?.cars ?? 0} {(r?.cars ?? 0) === 1 ? "αυτοκίνητο" : "αυτοκίνητα"}</span><span><Icon n="mail" s={14} /> {r?.opt_in ?? 0} δέχονται προσφορές</span></div>
          </li>
        ); })}</ul>
      </section>
      <section className="panel jump-t" id="markes">
        <h2>Αυτοκίνητα ανά μάρκα</h2>
        <p className="meta">Όλα τα αυτοκίνητα πραγματικών οδηγών μέχρι σήμερα (όχι μόνο της περιόδου): {brandCars} αυτοκίνητα σε {brands.length} μάρκες, με τα πιο συχνά μοντέλα.</p>
        {brands.length ? (
          <ul className="brg">{brands.map((b) => (
            <li key={b.brand}>
              <BrandBadge brand={b.brand} />
              <div className="brg-t">
                <div className="brg-r"><b>{b.brand}</b><span><b>{b.cars}</b> <small>{pct(b.cars, brandCars)}%</small></span></div>
                <small>{b.models.map(([m, n]) => n > 1 ? `${m} (${n})` : m).join(" · ")}{b.drivers !== b.cars ? ` · ${b.drivers} οδηγοί` : ""}</small>
                <span className="brg-bar" style={{ width: `${(b.cars / brandMax) * 100}%` }} />
              </div>
            </li>
          ))}</ul>
        ) : <p className="meta">Δεν υπάρχουν ακόμα αυτοκίνητα.</p>}
      </section>
      <section className="panel jump-t" id="epistrofi">
        <h2>Επιστροφή ανά εβδομάδα εγγραφής</h2>
        {cohorts.length && weeks ? (<>
          <div className="coh-sum">
            {avgRet.slice(0, 4).map((v, i) => v === null ? null : (
              <div key={i}><b>{v}%</b><small>ξαναμπήκαν την {i + 1}η εβδομάδα</small></div>
            ))}
          </div>
          <div className="coh" style={{ ["--wk" as string]: weeks }} role="table" aria-label="Επιστροφή ανά εβδομάδα εγγραφής">
            <div className="coh-r coh-hd" role="row"><span role="columnheader">Εγγραφή</span>{Array.from({ length: weeks }, (_, i) => <span key={i} role="columnheader">Εβδ {i + 1}</span>)}</div>
            {cohorts.map((c) => (
              <div className="coh-r" role="row" key={c.w}>
                <span className="coh-l" role="rowheader">{ymd(c.w)}<small>{c.n} {c.n === 1 ? "νέος" : "νέοι"}</small></span>
                {Array.from({ length: weeks }, (_, i) => {
                  const v = c.ret?.[i];
                  if (v === undefined || !c.n) return <span key={i} className="coh-c na" role="cell" title="Δεν έχει περάσει ακόμα" />;
                  const p = pct(v, c.n);
                  return <span key={i} className={`coh-c${p ? "" : " z"}${p >= 50 ? " hi" : ""}`} role="cell" style={{ ["--a" as string]: `${Math.max(p, 8)}%` }} title={`${v} από ${c.n} οδηγούς`}>{p}%<small>{v}/{c.n}</small></span>;
                })}
              </div>
            ))}
          </div>
          <div className="coh-key"><span>0%</span><i /><span>100%</span><span className="coh-key-na"><i /> δεν έχει περάσει ακόμα</span></div>
        </>) : <p className="meta">Δεν υπάρχουν ακόμα εγγραφές τις τελευταίες 8 εβδομάδες.</p>}
        <p className="meta">Κάθε γραμμή είναι οι οδηγοί μιας εβδομάδας εγγραφής· κάθε κουτί, τι ποσοστό τους συνδέθηκε ξανά την 1η, 2η… εβδομάδα μετά. Πάνω, ο μέσος όρος όλων.</p>
      </section>
      {welcome && <WelcomeSeries w={welcome} />}
      <h2 className="grp jump-t" id="g-epix"><Icon n="store" s={20} /> Επιχειρήσεις <small>σελίδες, ζήτηση και ραντεβού</small></h2>
      <section className="panel jump-t" id="epix">
        <h2>Πορεία επιχειρήσεων</h2>
        <p className="meta">Στήσιμο σελίδας: οι επιχειρήσεις που γράφτηκαν στην περίοδο. Ενδιαφέρον οδηγών και αποτέλεσμα: όλες οι επιχειρήσεις, ό,τι έγινε στην περίοδο{from ? ` (προβολές και επαφές ανά ημέρα μετρώνται ${s.events_since ? `από ${s.events_since}` : "από σήμερα"})` : ""}.</p>
        <Funnel phases={[
          { name: "Στήσιμο σελίδας", icon: "store", tone: "a", steps: [["Γράφτηκαν", b.signed], ["Εγκρίθηκαν, σελίδα στον κατάλογο", b.active, b.signed], ["Έβαλαν υπηρεσίες", b.services, b.active], ["Έβαλαν λογότυπο", b.logo, b.active]] },
          { name: "Ενδιαφέρον οδηγών", icon: "search", tone: "b", steps: [["Άνοιξαν σελίδα επιχείρησης", b.views], ["Πάτησαν κλήση ή οδηγίες", b.contacts, b.views], ["Έκλεισαν ραντεβού από τη σελίδα", b.bookings_driver, b.views]] },
          { name: "Αποτέλεσμα", icon: "star", tone: "c", steps: [["Ολοκληρώθηκαν ραντεβού", b.completed, b.bookings], ["Γράφτηκε εργασία", jobs?.with_booking ?? 0, b.completed], ["Πήρε κριτική", jobs?.with_review ?? 0, jobs?.by_business ?? 0]] },
        ]} />
        <p className="meta">Δεν ήρθαν: {b.no_show} · ραντεβού που πέρασαν οι ίδιες οι επιχειρήσεις: {b.bookings - b.bookings_driver} (μετράνε στα «Ολοκληρώθηκαν») · «Γράφτηκε εργασία»: εργασίες από ραντεβού · «Πήρε κριτική»: από όλες τις εργασίες επιχειρήσεων ({jobs?.by_business ?? 0}, οι {jobs?.business_no_booking ?? 0} χωρίς ραντεβού)</p>
      </section>
      <Suspense fallback={<section className="panel"><h2>Ανάγκες επιχειρήσεων</h2><p className="meta">Φόρτωση…</p></section>}><BizNeeds /></Suspense>
      <section className="panel jump-t" id="systaseis">
        <h2>Συστάσεις ανά επιχείρηση</h2>
        <p className="meta">Οδηγοί (με αυτοκίνητο και νέα πινακίδα) και επιχειρήσεις (εγκεκριμένες) που έφερε κάθε επιχείρηση με το link, το QR ή τις προσκλήσεις της. Όλες τις εποχές, όχι μόνο την περίοδο. Βάση για τις εκπτώσεις όταν μπουν συνδρομές.</p>
        {refByBiz.length ? (
          <div className="adm-coh-w"><table className="adm-coh">
            <thead><tr><th>Επιχείρηση</th><th>Οδηγοί</th><th>Επιχειρήσεις</th><th>Δεν μετράνε</th></tr></thead>
            <tbody>{refByBiz.map((x) => (
              <tr key={x.id}><td><Link href={`/epixeiriseis/${x.slug}`}>{x.name}</Link>
                <details><summary className="meta">λεπτομέρειες</summary><ul className="ref-adm">{x.rows.map((r) => (
                  <li key={r.user_id}><Link href={`/diaxeirisi/xristes/${r.user_id}`}>{r.name}</Link> · {r.kind === "driver" ? "οδηγός" : "επιχείρηση"} · {ymdGr(r.signed_at)}{r.counted ? " · ✅" : ` · ${r.why ?? "δεν μετράει"}`}</li>
                ))}</ul></details></td>
                <td>{x.d}</td><td>{x.b}</td><td>{x.no}</td></tr>
            ))}</tbody>
          </table></div>
        ) : <p className="meta">Καμία εγγραφή από σύσταση επιχείρησης ακόμα.</p>}
      </section>
      <h2 className="grp jump-t" id="g-business"><Icon n="euro" s={20} /> Business Validation <small>στόχοι επικύρωσης και έσοδα</small></h2>
      <section className="panel jump-t" id="stoxoi">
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
      {rv ? <div id="esoda" className="jump-t"><RevenueGates r={rv as Readiness} /></div> : null}
    </>
  );
}

// «Πότε ξεκινούν τα έσοδα»: each revenue stream opens when all its gates are met (targets in lib/revenue.ts,
// live numbers from admin_revenue_readiness(); always current totals, not the chosen period).
function RevenueGates({ r }: { r: Readiness }) {
  const fmt = (n: number, unit?: string) => `${n.toLocaleString("el-GR")}${unit ?? ""}`;
  return (
    <section className="panel" aria-labelledby="rv-h">
      <h2 id="rv-h">Πότε ξεκινούν τα έσοδα</h2>
      <p className="meta">Κάθε πηγή εσόδων ανοίγει όταν πιάσει όλα τα όριά της. Σημερινά σύνολα (όχι η περίοδος πάνω), χωρίς δοκιμαστικούς λογαριασμούς. Τα όρια είναι εκτιμήσεις, ίδια με το Project management.</p>
      <p className="meta">Τιμές από το Project management → Τιμολόγηση (23/12): Free δωρεάν για πάντα (μαζί με τις Κριτικές Google), Pro 19 €/μήνα ή 190 €/χρόνο. Ιδρυτικά μέλη: όλα δωρεάν εκτός από τα μηνύματα σε οδηγούς.</p>
      <ul className="rv">
        {revenueStreams(r).map((s) => {
          const ready = s.gates.every((g) => g.v >= g.of);
          return (
            <li key={s.name} className={`rv-s${ready ? " ok" : ""}`}>
              <div className="rv-t"><b>{s.name}</b><span className="rv-w">{ready ? "Έτοιμο" : s.when}</span></div>
              <small className="rv-why">{s.why}</small>
              {s.gates.map((g) => {
                const p = Math.min(100, Math.round((g.v / g.of) * 100));
                return (
                  <div key={g.label} className="rv-g">
                    <span className="rv-l">{g.label}</span>
                    <span className="rv-n"><b>{fmt(g.v, g.unit)}</b> / {fmt(g.of, g.unit)}</span>
                    <span className="rv-bar" aria-hidden><i style={{ width: `${Math.max(p, 2)}%` }} /></span>
                  </div>
                );
              })}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// Admin wording of the need tags (need_rows(): date within a month or up to 3 months late; 2+ detailing/washes in 6 months).
const NEED_ADMIN: Record<string, [string, string]> = {
  service: ["Service", "στις επόμενες 30 μέρες ή εκπρόθεσμο (ή σε 1.000 km)"],
  kteo: ["ΚΤΕΟ", "στις επόμενες 30 μέρες ή εκπρόθεσμο"],
  tyres: ["Έλεγχος ελαστικών", "στις επόμενες 30 μέρες ή εκπρόθεσμος"],
  detailing: ["Τακτικό detailing", "2+ detailing ή πλυσίματα τους τελευταίους 6 μήνες"],
};

type Effect = { sent: number; clicked: number; acted: number; dated: number; booked: number; job: number; pending: number; since: string | null; by_kind: { kind: string; label: string; sent: number; clicked: number; acted: number }[] };

// «Δουλεύουν οι υπενθυμίσεις;»: due reminders sent in the period that led to action within 14 days
// (the driver set a date of that car, booked for it or wrote a job), from admin_reminder_effect().
// Mobile first: a ring with the share, bars per action and per reminder kind (no wide table).
function ReminderEffect({ e }: { e: Effect }) {
  const p = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const share = p(e.acted, e.sent);
  const acts: [IconName, string, number][] = ([["cal", "Νέα ημερομηνία", e.dated], ["wrench", "Εργασία", e.job], ["clock", "Ραντεβού", e.booked]] as [IconName, string, number][]).sort((a, b) => b[2] - a[2]);
  return (
    <section className="panel jump-t" id="apotelesma">
      <h2>Δουλεύουν οι υπενθυμίσεις;</h2>
      <p className="meta">Email λήξης που στάλθηκαν στην περίοδο και μέσα σε 14 μέρες ο οδηγός έκανε κάτι για εκείνο το αυτοκίνητο. Χωρίς δοκιμαστικούς λογαριασμούς.</p>
      {e.sent ? <>
        <div className="re-hero" style={{ ["--p" as string]: `${share}%` }}>
          <div className="re-ring" role="img" aria-label={`${share}% οδήγησαν σε ενέργεια`}><span>{share}%</span></div>
          <div className="re-hero-t">
            <b>{e.acted} από {e.sent} υπενθυμίσεις</b>
            <span>οδήγησαν σε ενέργεια</span>
            {e.pending ? <small><Icon n="clock" s={13} /> {e.pending} είναι νεότερες από 14 μέρες και μπορεί ακόμα να μετρήσουν</small> : null}
          </div>
        </div>

        <h3 className="re-h">Τι έκαναν</h3>
        <ul className="re-bars">
          {acts.map(([ic, l, n]) => (
            <li key={l}><span className="re-l"><Icon n={ic} s={16} /> {l}</span><b>{n}</b><span className="re-bar" aria-hidden><i style={{ width: `${Math.max(p(n, e.sent), n ? 4 : 0)}%` }} /></span></li>
          ))}
          <li className="re-click"><span className="re-l"><Icon n="link" s={16} /> Πάτησαν το κουμπί του email</span><b>{e.clicked}</b><span className="re-bar" aria-hidden><i style={{ width: `${Math.max(p(e.clicked, e.sent), e.clicked ? 4 : 0)}%` }} /></span></li>
        </ul>

        <h3 className="re-h">Ανά υπενθύμιση</h3>
        <ul className="re-kinds">
          {e.by_kind.map((k) => (
            <li key={k.kind} className={k.acted ? "" : "zero"}>
              <div className="re-k-t"><b>{k.label}</b><span>{k.acted}/{k.sent} · <strong>{p(k.acted, k.sent)}%</strong></span></div>
              <span className="re-bar" aria-hidden><i style={{ width: `${Math.max(p(k.acted, k.sent), k.acted ? 4 : 0)}%` }} /></span>
              {k.clicked ? <small>{k.clicked} πάτησαν το κουμπί</small> : null}
            </li>
          ))}
        </ul>
        <p className="meta">Κάθε υπενθύμιση μετράει μία φορά, ακόμα κι αν ο οδηγός έκανε και τα τρία. Η ενέργεια μπορεί να έγινε και χωρίς το email, αλλά δείχνει αν η υπενθύμιση πέφτει τη σωστή στιγμή.</p>
      </> : <p className="meta">Καμία υπενθύμιση στην περίοδο{e.since ? ` (καταγραφή από ${e.since.split("-").reverse().join("/")})` : ""}.</p>}
    </section>
  );
}
