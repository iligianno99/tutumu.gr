import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { NEEDS_Q, type BizNeedsRow } from "@/lib/bizNeeds";
import { fmtDate } from "@/lib/cars";
import Icon, { type IconName } from "@/components/Icon";

/** «Ανάγκες επιχειρήσεων»: answers to /epixeirisi/anagkes, grouped by question (owner 01/01/2027). */
export default async function BizNeeds() {
  const { data } = await (await createClient()).rpc("admin_biz_needs");
  const d = (data ?? { rows: [], active: 0, dismissed: 0, skipped: 0 }) as { rows: BizNeedsRow[]; active: number; dismissed: number; skipped?: number };
  const who = (r: BizNeedsRow) => r.lead_id ? <Link href={`/diaxeirisi/leads/${r.lead_id}`}>{r.name}</Link> : <Link href={`/epixeiriseis/${r.slug}`}>{r.name}</Link>;
  return (
    <section className="panel jump-t" id="anagkes-epix">
      <h2>Ανάγκες επιχειρήσεων</h2>
      {(() => {
        const pct = d.active ? Math.round((d.rows.length / d.active) * 100) : 0;
        const left = Math.max(0, d.active - d.rows.length);
        const tiles: [IconName, number, string, string][] = [["check", d.rows.length, "Απάντησαν", "ok"], ["clock", left, "Δεν απάντησαν", "wait"], ["redo", d.dismissed, "«Όχι τώρα»", "no"], ["arrow", d.skipped ?? 0, "«Παράλειψη»", "skip"]];
        return (<>
          <div className="bnd-bar" aria-label={`${pct}% απάντησαν`}><i style={{ width: `${pct}%` }} /><span><b>{d.rows.length}/{d.active}</b> ενεργές · {pct}%</span></div>
          <div className="bnd-tiles">{tiles.map(([ic, n, l, t]) => <div key={l} className={`bnd-t bnd-${t}`}><Icon n={ic} s={16} /><b>{n}</b><small>{l}</small></div>)}</div>
          <p className="bnd-rule"><span><Icon n="cal" s={13} /> από 2η μέρα</span><span><Icon n="redo" s={13} /> «Όχι τώρα» → αύριο</span><span><Icon n="arrow" s={13} /> 3× → «Παράλειψη» 30 μέρες</span></p>
        </>);
      })()}
      {d.rows.length ? (
        <div className="nd-adm">
          {NEEDS_Q.map((q, i) => {
            const rows = d.rows.filter((r) => r.answers[q.k]);
            return (
              <details key={q.k} open={i === 0}>
                <summary><Icon n={q.icon} s={16} /> <b>{i + 1}. {q.q}</b> <span className="meta">· {rows.length}</span></summary>
                {rows.length ? <ul>{rows.map((r) => <li key={r.business_id}><p>«{r.answers[q.k]}»</p><small className="meta">{who(r)}{r.area ? ` · ${r.area}` : ""} · {fmtDate(r.answered_at.slice(0, 10))}</small></li>)}</ul> : <p className="meta">Καμία απάντηση ακόμα.</p>}
              </details>
            );
          })}
        </div>
      ) : <p className="bnd-empty"><Icon n="chat" s={18} /> Καμία απάντηση ακόμα</p>}
    </section>
  );
}
