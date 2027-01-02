import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { NEEDS_Q, type BizNeedsRow } from "@/lib/bizNeeds";
import { fmtDate } from "@/lib/cars";
import Icon from "@/components/Icon";

/** «Ανάγκες επιχειρήσεων»: answers to /epixeirisi/anagkes, grouped by question (owner 01/01/2027). */
export default async function BizNeeds() {
  const { data } = await (await createClient()).rpc("admin_biz_needs");
  const d = (data ?? { rows: [], active: 0, dismissed: 0, skipped: 0 }) as { rows: BizNeedsRow[]; active: number; dismissed: number; skipped?: number };
  const who = (r: BizNeedsRow) => r.lead_id ? <Link href={`/diaxeirisi/leads/${r.lead_id}`}>{r.name}</Link> : <Link href={`/epixeiriseis/${r.slug}`}>{r.name}</Link>;
  return (
    <section className="panel jump-t" id="anagkes-epix">
      <h2>Ανάγκες επιχειρήσεων</h2>
      <p className="meta">Απαντήσεις στο «Οι ανάγκες σου» (κάρτα στον Πίνακα των ενεργών επιχειρήσεων από τη 2η μέρα σύνδεσης ως να απαντήσουν, σελίδα /epixeirisi/anagkes). Απάντησαν <b>{d.rows.length}</b> από {d.active} ενεργές{d.dismissed ? ` · ${d.dismissed} πάτησαν «Όχι τώρα» χωρίς να απαντήσουν (η κάρτα ξαναβγαίνει την επόμενη μέρα)` : ""}{d.skipped ? ` · ${d.skipped} πάτησαν «Παράλειψη» (ξαναβγαίνει σε 30 μέρες)` : ""}. Μετά από 3 «Όχι τώρα» η κάρτα δείχνει και «Παράλειψη». Όλες τις εποχές, χωρίς τις «(Test)».</p>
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
      ) : <p className="meta">Καμία απάντηση ακόμα.</p>}
    </section>
  );
}
