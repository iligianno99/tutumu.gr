import Link from "next/link";

export type Series = { grain: "hour" | "day" | "week"; from: string; to: string; points: { k: string; v: number; pv: number; s: number; b: number }[] };
type Metric = "v" | "pv" | "s" | "b";
export const METRICS: [Metric, string, string][] = [["v", "Επισκέπτες", "επισκέπτες"], ["pv", "Προβολές", "προβολές σελίδων"], ["s", "Εγγραφές", "εγγραφές οδηγών"], ["b", "Ραντεβού", "ραντεβού"]];

const dm = (ymd: string) => { const [, m, d] = ymd.split("-"); return `${d}/${m}`; };
function scale(n: number) {
  if (n <= 4) { const top = Math.max(1, n); return Array.from({ length: top + 1 }, (_, i) => i); }
  const raw = n / 4, p = 10 ** Math.floor(Math.log10(raw)), r = raw / p;
  const step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * p;
  const top = Math.ceil(n / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

export default function AdminChart({ data, metric, href, nowHour }: { data: Series; metric: Metric; href: (m: Metric) => string; nowHour: number | null }) {
  const pts = data.points;
  const vals = pts.map((p) => p[metric]);
  const ticks = scale(Math.max(0, ...vals));
  const top = ticks[ticks.length - 1];
  const peak = vals.indexOf(Math.max(...vals));
  const total = vals.reduce((a, b) => a + b, 0);
  const unit = METRICS.find((m) => m[0] === metric)![2];
  const every = data.grain === "hour" ? 3 : Math.max(1, Math.ceil(pts.length / 7));
  const label = (k: string) => (data.grain === "hour" ? `${k}:00` : data.grain === "week" ? `εβδ. ${dm(k)}` : dm(k));
  const title = data.grain === "hour" ? "ανά ώρα" : data.grain === "day" ? "ανά ημέρα" : "ανά εβδομάδα";

  return (
    <section className="panel ch">
      <div className="ch-h"><h2>Δραστηριότητα {title}</h2><span className="meta">{total} {unit}</span></div>
      <div className="chips crm-chips" role="group" aria-label="Μέτρηση">
        {METRICS.map(([k, l]) => <Link key={k} href={href(k)} scroll={false} className={`chip${k === metric ? " on" : ""}`}>{l}</Link>)}
      </div>
      <div className="ch-plot" role="img" aria-label={`${unit} ${title}: σύνολο ${total}, μέγιστο ${vals[peak] ?? 0} στις ${pts[peak] ? label(pts[peak].k) : "—"}`}>
        <div className="ch-y" aria-hidden>{[...ticks].reverse().map((t) => <span key={t}>{t}</span>)}</div>
        <div className="ch-area">
          <div className="ch-grid" aria-hidden>{ticks.map((t) => <i key={t} style={{ bottom: `${(t / top) * 100}%` }} />)}</div>
          <div className="ch-cols">
            {pts.map((p, i) => {
              const v = p[metric];
              const future = nowHour !== null && Number(p.k) > nowHour;
              return (
                <div key={p.k} className={`ch-c${future ? " fut" : ""}`} tabIndex={0} aria-label={`${label(p.k)}: ${future ? "δεν έχει έρθει" : `${v} ${unit}`}`}>
                  {v > 0 ? <span className="ch-b" style={{ height: `${(v / top) * 100}%` }}>{i === peak ? <em>{v}</em> : null}</span> : null}
                  <span className={`ch-tip ${i < pts.length / 2 ? "l" : "r"}`} aria-hidden><b>{label(p.k)}</b>{future ? "δεν έχει έρθει" : <>{p.v} επισκέπτες · {p.pv} προβολές<br />{p.s} εγγραφές · {p.b} ραντεβού</>}</span>
                  <span className="ch-x" aria-hidden>{i % every === 0 ? (data.grain === "hour" ? p.k : dm(p.k)) : ""}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <details className="ch-t">
        <summary>Πίνακας τιμών</summary>
        <div className="adm-coh-w"><table className="adm-coh">
          <thead><tr><th>{data.grain === "hour" ? "Ώρα" : data.grain === "day" ? "Ημέρα" : "Εβδομάδα"}</th>{METRICS.map(([k, l]) => <th key={k} className="n">{l}</th>)}</tr></thead>
          <tbody>{pts.filter((p) => p.v + p.pv + p.s + p.b > 0).map((p) => <tr key={p.k}><td>{label(p.k)}</td><td className="n">{p.v}</td><td className="n">{p.pv}</td><td className="n">{p.s}</td><td className="n">{p.b}</td></tr>)}</tbody>
        </table></div>
      </details>
    </section>
  );
}
