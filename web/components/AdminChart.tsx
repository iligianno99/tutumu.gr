"use client";
import { useState } from "react";

export type Series = { grain: "hour" | "day" | "week"; from: string; to: string; points: { k: string; v: number; pv: number; s: number; b: number }[] };
type Metric = "v" | "pv" | "s" | "b";
// Fixed order and colour per metric (validated categorical palette; colours follow the metric, never its position).
export const METRICS: [Metric, string, string][] = [["v", "Επισκέπτες", "επισκέπτες"], ["pv", "Προβολές", "προβολές σελίδων"], ["s", "Εγγραφές", "εγγραφές οδηγών"], ["b", "Ραντεβού", "ραντεβού"]];

const dm = (ymd: string) => { const [, m, d] = ymd.split("-"); return `${d}/${m}`; };
function scale(n: number) {
  if (n <= 4) { const top = Math.max(1, n); return Array.from({ length: top + 1 }, (_, i) => i); }
  const raw = n / 4, p = 10 ** Math.floor(Math.log10(raw)), r = raw / p;
  const step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * p;
  const top = Math.ceil(n / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

// All four actions in one chart (grouped bars on one axis); tap a chip to show or hide a metric, at least one stays on.
export default function AdminChart({ data, nowHour }: { data: Series; nowHour: number | null }) {
  const [on, setOn] = useState<Metric[]>(["v", "pv", "s", "b"]);
  const toggle = (k: Metric) => setOn((cur) => (cur.includes(k) ? (cur.length > 1 ? cur.filter((x) => x !== k) : cur) : METRICS.map(([m]) => m).filter((m) => m === k || cur.includes(m))));
  const pts = data.points;
  const shown = METRICS.filter(([k]) => on.includes(k));
  const ticks = scale(Math.max(0, ...pts.flatMap((p) => on.map((k) => p[k]))));
  const top = ticks[ticks.length - 1];
  const sum = (k: Metric) => pts.reduce((a, p) => a + p[k], 0);
  const every = data.grain === "hour" ? 3 : Math.max(1, Math.ceil(pts.length / 7));
  const label = (k: string) => (data.grain === "hour" ? `${k}:00` : data.grain === "week" ? `εβδ. ${dm(k)}` : dm(k));
  const title = data.grain === "hour" ? "ανά ώρα" : data.grain === "day" ? "ανά ημέρα" : "ανά εβδομάδα";

  return (
    <section className="panel ch">
      <div className="ch-h"><h2>Δραστηριότητα {title}</h2><span className="meta">Πάτα για να κρύψεις ή να δείξεις</span></div>
      <div className="ch-leg" role="group" aria-label="Μετρήσεις στο γράφημα">
        {METRICS.map(([k, l]) => (
          <button key={k} type="button" className={`ch-k m-${k}${on.includes(k) ? " on" : ""}`} aria-pressed={on.includes(k)} onClick={() => toggle(k)}>
            <i aria-hidden /><span>{l}</span><b>{sum(k)}</b>
          </button>
        ))}
      </div>
      <div className="ch-plot" role="img" aria-label={`${title}: ${shown.map(([k, , u]) => `${sum(k)} ${u}`).join(", ")}`}>
        <div className="ch-y" aria-hidden>{[...ticks].reverse().map((t) => <span key={t}>{t}</span>)}</div>
        <div className="ch-area">
          <div className="ch-grid" aria-hidden>{ticks.map((t) => <i key={t} style={{ bottom: `${(t / top) * 100}%` }} />)}</div>
          <div className="ch-cols">
            {pts.map((p, i) => {
              const future = nowHour !== null && Number(p.k) > nowHour;
              return (
                <div key={p.k} className={`ch-c${future ? " fut" : ""}`} tabIndex={0} aria-label={`${label(p.k)}: ${future ? "δεν έχει έρθει" : shown.map(([k, , u]) => `${p[k]} ${u}`).join(", ")}`}>
                  <span className="ch-g">{shown.map(([k]) => <span key={k} className={`ch-b m-${k}`} style={{ height: p[k] > 0 ? `${(p[k] / top) * 100}%` : 0 }} />)}</span>
                  <span className={`ch-tip ${i < pts.length / 2 ? "l" : "r"}`} aria-hidden><b>{label(p.k)}</b>{future ? "δεν έχει έρθει" : shown.map(([k, , u]) => <span key={k} className={`ch-tr m-${k}`}><i />{p[k]} {u}</span>)}</span>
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
