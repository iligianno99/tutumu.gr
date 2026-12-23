import Link from "next/link";
import Icon, { type IconName } from "@/components/Icon";

// Shared by the admin dashboard (/diaxeirisi) and /diaxeirisi/statistika.
export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
export const ymd = (s: string) => new Date(s).toLocaleDateString("el-GR", { day: "numeric", month: "short" });

// Growth (admin_growth): North Star now and per week, due reminders sent → clicked → came back in 3 days, business invitations.
export type Growth = {
  north_star: number; drivers: number; weekly: [string, number][];
  reminders: { sent: number; clicked: number; back3: number; days_since: string | null };
  invites: { created: number; emailed: number; claimed: number; active: number;
    by_business: { name: string; slug: string; created: number; emailed: number; claimed: number; active: number }[] };
};

export function NorthStar({ g }: { g: Growth }) {
  const first = g.weekly.findIndex(([, n]) => n > 0);
  const wk = first < 0 ? g.weekly.slice(-4) : g.weekly.slice(Math.max(0, Math.min(first, g.weekly.length - 4)));
  const max = Math.max(1, ...wk.map(([, n]) => n));
  const prev = wk.length > 1 ? wk[wk.length - 2][1] : 0, diff = g.north_star - prev;
  return (
    <section className="panel ns">
      <div className="ns-top">
        <span className="ns-ic"><Icon n="bell" s={22} /></span>
        <div><small>North Star</small><h2>Οδηγοί που παίρνουν υπενθυμίσεις</h2></div>
      </div>
      <p className="ns-n"><b>{g.north_star}</b><span>από {g.drivers} οδηγούς · {pct(g.north_star, g.drivers)}%</span>
        <em className={diff > 0 ? "up" : diff < 0 ? "down" : ""}>{diff > 0 ? `+${diff}` : diff} από την προηγούμενη εβδομάδα</em></p>
      <ol className="ns-bars" aria-label="Ανά εβδομάδα">
        {wk.map(([w, n]) => <li key={w}><span style={{ height: `${Math.max(4, (n / max) * 100)}%` }} /><b>{n}</b><small>{ymd(w)}</small></li>)}
      </ol>
      <p className="meta">Οδηγοί με τουλάχιστον ένα αυτοκίνητο με ημερομηνία που στέλνει υπενθύμιση (ΚΤΕΟ, ασφάλεια, τέλη, service, λάδια… όχι ληγμένη πάνω από 7 μέρες). Πρέπει να ανεβαίνει κάθε εβδομάδα. Η τιμή κάθε εβδομάδας είναι στο τέλος της (Κυριακή).</p>
    </section>
  );
}

// Weekly active drivers and return after 7 days (admin_activity; user_days from 10/12/2026).
export type Activity = { wau: number; mau: number; drivers: number; weekly: [string, number][]; d7: { cohort: number; back: number; young: number }; since: string | null };

export function ActiveDrivers({ a }: { a: Activity }) {
  const first = a.weekly.findIndex(([, n]) => n > 0);
  const wk = first < 0 ? a.weekly.slice(-4) : a.weekly.slice(Math.max(0, Math.min(first, a.weekly.length - 4)));
  const max = Math.max(1, ...wk.map(([, n]) => n));
  return (
    <section className="panel ac">
      <h2>Ενεργοί οδηγοί</h2>
      <div className="ac-row">
        <p className="ac-n"><b>{a.wau}</b><span>αυτή την εβδομάδα (7 μέρες)</span><small>{a.mau} σε 30 μέρες · από {a.drivers} οδηγούς</small></p>
        <p className="ac-n"><b>{a.d7.cohort ? `${pct(a.d7.back, a.d7.cohort)}%` : "—"}</b><span>επέστρεψαν μετά από 7 μέρες</span>
          <small>{a.d7.cohort ? `${a.d7.back} από ${a.d7.cohort} που γράφτηκαν στην περίοδο` : "κανείς δεν έχει 7 μέρες ακόμα"}{a.d7.young ? ` · ${a.d7.young} νεότεροι` : ""}</small></p>
      </div>
      <ol className="ns-bars" aria-label="Ενεργοί οδηγοί ανά εβδομάδα">
        {wk.map(([w, n]) => <li key={w}><span style={{ height: `${Math.max(4, (n / max) * 100)}%` }} /><b>{n}</b><small>{ymd(w)}</small></li>)}
      </ol>
      <p className="meta">Ενεργός: οδηγός που μπήκε συνδεδεμένος στην εφαρμογή. Επιστροφή: μπήκε ξανά 7 ή περισσότερες μέρες μετά την εγγραφή. Μετράμε από {a.since ? new Date(a.since).toLocaleDateString("el-GR") : "σήμερα"}. Η μπάρα είναι η εβδομάδα που ξεκινά τη Δευτέρα.</p>
    </section>
  );
}

// One headline number: coloured icon, label, big value, optional percentage chip and a line of context.
export function Kpi({ icon, tone, label, value, sub, pctOf, pctLabel, href, alert }: { icon: IconName; tone: "v" | "pv" | "s" | "b"; label: string; value: number | string; sub: string; pctOf?: [number, number]; pctLabel?: string; href?: string; alert?: boolean }) {
  const body = (
    <>
      <span className="kp-ic" aria-hidden><Icon n={icon} s={20} /></span>
      <div className="kp-t">
        <span className="kp-l">{label}</span>
        <b className="kp-n">{value}{pctOf && pctOf[1] > 0 ? <em className="kp-p">{pct(pctOf[0], pctOf[1])}%{pctLabel ? ` ${pctLabel}` : ""}</em> : null}</b>
        <small>{sub}</small>
      </div>
    </>
  );
  const cls = `kp-c m-${tone}${alert ? " kp-alert" : ""}`;
  return href ? <Link href={href} className={`${cls} kp-a`}>{body}</Link> : <div className={cls}>{body}</div>;
}
