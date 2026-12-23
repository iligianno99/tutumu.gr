import Link from "next/link";
import DateInput from "@/components/DateInput";
import Icon, { type IconName } from "@/components/Icon";
import { createClient } from "@/lib/supabase/server";
import { addDays } from "@/lib/bookings";
import { eur, fmtDate, today } from "@/lib/cars";

// Dashboard statistics of the business for a period: page views, contacts, bookings, jobs and reviews.
// Period from the URL: ?per=simera|minas|3m, or ?apo=YYYY-MM-DD&eos=YYYY-MM-DD; default this month.
const PERIODS: [string, string][] = [["simera", "Σήμερα"], ["minas", "Αυτό τον μήνα"], ["3m", "Τελευταίοι 3 μήνες"]];
const CONTACTS: [string, string, string][] = [["call", "Κλήσεις", "phone"], ["viber", "Viber", "viber"], ["whatsapp", "WhatsApp", "whatsapp"], ["email", "Email", "mail"], ["map", "Οδηγίες χάρτη", "pin"], ["web", "Επισκέψεις site", "globe"]];
type S = {
  events: Record<string, number>; since: string | null; requests: number; bookings: Record<string, number>;
  jobs: number; revenue: number; customers: number; reviews: number; rating: number | null;
};
const ymd = /^\d{4}-\d{2}-\d{2}$/;
const fmtShort = (d: string) => fmtDate(d).slice(0, 5);

export function statsRange(sp: { per?: string; apo?: string; eos?: string }) {
  const t = today();
  if (sp.apo && ymd.test(sp.apo)) {
    const to = sp.eos && ymd.test(sp.eos) && sp.eos <= t ? sp.eos : t;
    const from = sp.apo <= to ? sp.apo : to;
    return { key: "custom", from, to };
  }
  if (sp.per === "simera") return { key: "simera", from: t, to: t };
  if (sp.per === "3m") { const [y, m, d] = t.split("-").map(Number); const back = new Date(Date.UTC(y, m - 4, d)); return { key: "3m", from: addDays(back.toISOString().slice(0, 10), 1), to: t }; }
  return { key: "minas", from: `${t.slice(0, 8)}01`, to: t };
}

export default async function BizStats({ sp, rating, reviewCount }: { sp: { per?: string; apo?: string; eos?: string }; rating: number; reviewCount: number }) {
  const r = statsRange(sp);
  const { data } = await (await createClient()).rpc("business_stats", { p_from: r.from, p_to: r.to });
  const s = (data ?? { events: {}, since: null, requests: 0, bookings: {}, jobs: 0, revenue: 0, customers: 0, reviews: 0, rating: null }) as S;
  const ev = (k: string) => Number(s.events?.[k] ?? 0);
  const bk = (k: string) => Number(s.bookings?.[k] ?? 0);
  const views = ev("views");
  const contacts = CONTACTS.reduce((n, [k]) => n + ev(k), 0);
  const maxC = Math.max(1, ...CONTACTS.map(([k]) => ev(k)));
  const rangeL = r.from === r.to ? fmtDate(r.from) : `${fmtShort(r.from)} – ${fmtDate(r.to)}`;
  const early = s.since && r.from < s.since;
  const bookingRows: [string, number, IconName, string][] = [["Επιβεβαιωμένα", bk("approved"), "check", "ok"], ["Ολοκληρώθηκαν", bk("completed"), "trophy", "ok"], ["Ακυρώθηκαν", bk("cancelled"), "x", "no"], ["Δεν ήρθαν", bk("no_show"), "alert", "warn"], ["Σε αναμονή", bk("requested"), "clock", "wait"]];

  return (
    <section className="bst" id="statistika">
      <div className="bst-h">
        <h2>Στατιστικά</h2>
        <span className="meta">{rangeL}</span>
      </div>
      <div className="bst-per" role="group" aria-label="Περίοδος">
        {PERIODS.map(([k, l]) => <Link key={k} href={`/epixeirisi?per=${k}#statistika`} scroll={false} className={`chip${r.key === k ? " on" : ""}`} aria-current={r.key === k ? "true" : undefined}>{l}</Link>)}
        <details className="bst-cust" open={r.key === "custom"}>
          <summary className={`chip${r.key === "custom" ? " on" : ""}`}><Icon n="cal" s={15} /> {r.key === "custom" ? rangeL : "Άλλες ημερομηνίες"}</summary>
          <form action="/epixeirisi#statistika" className="bst-cust-f">
            <div><label htmlFor="st-apo">Από</label><DateInput id="st-apo" name="apo" defaultValue={r.key === "custom" ? r.from : ""} max={today()} required /></div>
            <div><label htmlFor="st-eos">Έως</label><DateInput id="st-eos" name="eos" defaultValue={r.key === "custom" ? r.to : today()} max={today()} /></div>
            <button className="btn sm">Εφαρμογή</button>
          </form>
        </details>
      </div>

      <div className="bst-grid">
        <article className="bst-c c-view">
          <h3><span className="bst-i"><Icon n="chart" s={18} /></span> Προβολή</h3>
          <p className="bst-big"><b>{views}</b><span>προβολές σελίδας</span></p>
          <p className="bst-note">{views ? <><b>{Math.round((contacts / views) * 100)}%</b> των προβολών έγιναν επαφή μαζί σου</> : "Κανείς δεν είδε τη σελίδα σου σε αυτή την περίοδο."}</p>
        </article>

        <article className="bst-c c-contact">
          <h3><span className="bst-i"><Icon n="phone" s={18} /></span> Επικοινωνία</h3>
          <p className="bst-big"><b>{contacts}</b><span>επαφές από οδηγούς</span></p>
          <ul className="bst-bars">{CONTACTS.map(([k, l, ic]) => (
            <li key={k}><span><Icon n={ic as IconName} s={16} />{l}</span><i><em style={{ width: `${(ev(k) / maxC) * 100}%` }} /></i><b>{ev(k)}</b></li>
          ))}</ul>
        </article>

        <article className="bst-c c-book">
          <h3><span className="bst-i"><Icon n="cal" s={18} /></span> Ραντεβού</h3>
          <p className="bst-big"><b>{s.requests}</b><span>αιτήματα από οδηγούς</span></p>
          <ul className="bst-rows">{bookingRows.map(([l, n, ic, tone]) => <li key={l}><span><i className={`bst-ic bi-${tone}`}><Icon n={ic} s={15} /></i>{l}</span><b>{n}</b></li>)}</ul>
          <p className="bst-note">Τα ραντεβού μετράνε με την ημέρα τους, τα αιτήματα με την ημέρα που έγιναν.</p>
        </article>

        <article className="bst-c c-job">
          <h3><span className="bst-i"><Icon n="wrench" s={18} /></span> Εργασίες</h3>
          <p className="bst-big"><b>{s.jobs}</b><span>εργασίες στο βιβλίο service</span></p>
          <ul className="bst-rows">
            <li><span><i className="bst-ic bi-job"><Icon n="receipt" s={15} /></i>Τζίρος που καταγράφηκε</span><b>{eur(Number(s.revenue))}</b></li>
            <li><span><i className="bst-ic bi-job"><Icon n="users" s={15} /></i>Πελάτες</span><b>{s.customers}</b></li>
          </ul>
        </article>

        <article className="bst-c c-rev">
          <h3><span className="bst-i"><Icon n="star" s={18} /></span> Κριτικές</h3>
          <p className="bst-big"><b>{s.reviews}</b><span>{s.reviews === 1 ? "νέα κριτική" : "νέες κριτικές"}</span></p>
          <ul className="bst-rows">
            <li><span><i className="bst-ic bi-rev"><Icon n="star" s={15} /></i>Μέσος όρος περιόδου</span><b>{s.rating ? String(s.rating).replace(".", ",") : "–"}</b></li>
            <li><span><i className="bst-ic bi-rev"><Icon n="trophy" s={15} /></i>Συνολικά</span><b>{reviewCount ? `${String(rating.toFixed(1)).replace(".", ",")} · ${reviewCount}` : "–"}</b></li>
          </ul>
          <Link className="bst-more" href="/epixeirisi/kritikes">Δες τις κριτικές <Icon n="chevron" s={14} /></Link>
        </article>
      </div>
      {early && <p className="meta">Οι προβολές και οι επαφές μετράνε ανά ημέρα από {fmtDate(s.since!)}.</p>}
    </section>
  );
}
