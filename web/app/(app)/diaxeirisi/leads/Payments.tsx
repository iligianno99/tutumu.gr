import Link from "next/link";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import DateInput from "@/components/DateInput";
import { fmtDate } from "@/lib/cars";
import { eur } from "@/lib/deals";
import { MANUAL, METHOD_L, PAY_STATE, payName, payState, payTotals, type Payment } from "@/lib/payments";
import { addPayment, deletePayment, editPayment, markPaid, splitPayment, unpay } from "./payActions";
import { H } from "./Bits";

type SP = { neapliromi?: string; plirothike?: string; doseis?: string; allagi?: string };

const Methods = ({ id, def = "bank" }: { id: string; def?: string }) => (
  <fieldset className="ld-fs"><legend>Πώς πληρώθηκε</legend>
    <div className="chips ld-kinds">{MANUAL.map(([k, l, ic]) => <label key={k} className="chip"><input type="radio" name="method" value={k} defaultChecked={k === def} /> <Icon n={ic} s={14} /> {l}</label>)}</div>
    <input name="note" aria-label={`Σημείωση ${id}`} maxLength={300} placeholder="Σημείωση (προαιρετικά), π.χ. αρ. απόδειξης" />
  </fieldset>
);
const Every = ({ id }: { id: string }) => (
  <div><label htmlFor={`ev-${id}`}>Κάθε</label><select id={`ev-${id}`} name="every" defaultValue="1">{[[1, "1 μήνα"], [2, "2 μήνες"], [3, "3 μήνες"], [6, "6 μήνες"]].map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
);

/** Lead page section «Πληρωμές»: what is owed and paid, instalments, manual «paid on». Stripe payments are read only. */
export default function Payments({ leadId, pays, sp, now, suggest }: { leadId: string; pays: Payment[]; sp: SP; now: string; suggest: number }) {
  const t = payTotals(pays, now);
  const base = `/diaxeirisi/leads/${leadId}`;
  const sorted = [...pays].sort((a, b) => Number(!!a.paid_on) - Number(!!b.paid_on) || (a.paid_on ? (b.paid_on ?? "").localeCompare(a.paid_on) : a.due_on.localeCompare(b.due_on)));
  return (
    <section className="panel" id="pay">
      <div className="ld-h"><H i="receipt" n={pays.filter((p) => !p.paid_on).length}>Πληρωμές</H>
        <Link className="btn ghost sm" href={`${base}?neapliromi=1#pay`}><Icon n="plus" s={16} /> Πληρωμή</Link></div>
      {pays.length ? (
        <div className="pay-sum">
          <span className="ok"><small>Πληρώθηκαν</small><b>{eur(t.paid)}</b></span>
          <span><small>Ανοιχτά</small><b>{eur(t.open)}</b></span>
          <span className={t.late ? "late" : ""}><small>Καθυστερούν</small><b>{eur(t.late)}</b></span>
        </div>
      ) : null}
      {sp.neapliromi ? (
        <form action={addPayment} className="ld-sub"><Pending /><input type="hidden" name="lead_id" value={leadId} />
          <b>Νέα πληρωμή</b>
          <div className="two"><div><label htmlFor="pt">Για τι</label><input id="pt" name="title" maxLength={120} placeholder="π.χ. Συνδρομή Pro 2027" /></div>
            <div><label htmlFor="pa">Ποσό ευρώ</label><input id="pa" name="amount" inputMode="decimal" required defaultValue={suggest || ""} /></div></div>
          <div className="two"><div><label htmlFor="pd">Οφείλεται στις (ή 1η δόση)</label><DateInput id="pd" name="due_on" defaultValue={now} /></div>
            <div><label htmlFor="pp">Δόσεις</label><select id="pp" name="parts" defaultValue="1">{[1, 2, 3, 4, 6, 10, 12].map((n) => <option key={n} value={n}>{n === 1 ? "Εφάπαξ" : `${n} δόσεις`}</option>)}</select></div></div>
          <div className="two"><Every id="new" /><div><label htmlFor="ppo">Πληρώθηκε στις (μόνο εφάπαξ)</label><DateInput id="ppo" name="paid_on" /></div></div>
          <Methods id="new" />
          <p className="meta">Σε δόσεις: το ποσό μοιράζεται ίσα και κάθε δόση σημειώνεται χωριστά όταν πληρωθεί. Οι πληρωμές μέσω Stripe θα γράφονται εδώ μόνες τους.</p>
          <div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn sm ok"><Icon n="check" s={16} /> Αποθήκευση</button><Link className="btn no sm" href={`${base}#pay`}>Άκυρο</Link></div>
        </form>
      ) : null}
      {sorted.length ? (
        <ul className="dl-list pay-list">{sorted.map((p) => {
          const st = payState(p, now);
          return (
            <li key={p.id} className={st}>
              <div className="ld-row"><b>{payName(p)}</b><span className={`pay-st ${st}`}>{PAY_STATE[st]}</span></div>
              <span className="ld-facts">
                <span className="ld-fact"><Icon n="euro" s={14} /> {eur(Number(p.amount))}</span>
                {p.paid_on ? <span className="ld-fact"><Icon n="check" s={14} /> {fmtDate(p.paid_on)} · {METHOD_L[p.method ?? ""] ?? ""}</span>
                  : <span className="ld-fact"><Icon n="cal" s={14} /> οφείλεται {p.due_on === now ? "σήμερα" : fmtDate(p.due_on)}</span>}
                {p.note ? <span className="ld-fact"><Icon n="note" s={14} /> {p.note}</span> : null}
              </span>
              {sp.plirothike === p.id ? (
                <form action={markPaid} className="ld-sub"><Pending /><input type="hidden" name="id" value={p.id} />
                  <label htmlFor={`po-${p.id}`}>Πληρώθηκε στις</label><DateInput id={`po-${p.id}`} name="paid_on" defaultValue={now} max={now} />
                  <Methods id={p.id} />
                  <div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn sm ok"><Icon n="check" s={16} /> Πληρώθηκε</button><Link className="btn no sm" href={`${base}#pay`}>Άκυρο</Link></div>
                </form>
              ) : sp.doseis === p.id ? (
                <form action={splitPayment} className="ld-sub"><Pending /><input type="hidden" name="id" value={p.id} />
                  <b>{eur(Number(p.amount))} σε δόσεις</b>
                  <div className="two"><div><label htmlFor={`pn-${p.id}`}>Δόσεις</label><select id={`pn-${p.id}`} name="parts" defaultValue="3">{[2, 3, 4, 6, 10, 12].map((n) => <option key={n} value={n}>{n} δόσεις</option>)}</select></div><Every id={p.id} /></div>
                  <label htmlFor={`pf-${p.id}`}>Πρώτη δόση στις</label><DateInput id={`pf-${p.id}`} name="first" defaultValue={p.due_on} />
                  <div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn sm ok"><Icon n="check" s={16} /> Χώρισε σε δόσεις</button><Link className="btn no sm" href={`${base}#pay`}>Άκυρο</Link></div>
                </form>
              ) : sp.allagi === p.id ? (
                <form action={editPayment} className="ld-sub"><Pending /><input type="hidden" name="id" value={p.id} />
                  <div className="two"><div><label htmlFor={`et-${p.id}`}>Για τι</label><input id={`et-${p.id}`} name="title" defaultValue={p.title} maxLength={120} /></div>
                    <div><label htmlFor={`ea-${p.id}`}>Ποσό ευρώ</label><input id={`ea-${p.id}`} name="amount" inputMode="decimal" defaultValue={p.amount} required /></div></div>
                  <label htmlFor={`ed-${p.id}`}>Οφείλεται στις</label><DateInput id={`ed-${p.id}`} name="due_on" defaultValue={p.due_on} />
                  <input name="note" aria-label="Σημείωση" defaultValue={p.note ?? ""} maxLength={300} placeholder="Σημείωση" />
                  <div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn sm ok"><Icon n="check" s={16} /> Αποθήκευση</button><Link className="btn no sm" href={`${base}#pay`}>Άκυρο</Link></div>
                </form>
              ) : p.paid_on ? (p.method !== "stripe" ? <form action={unpay}><Pending /><input type="hidden" name="id" value={p.id} /><button className="btn ghost sm"><Icon n="redo" s={16} /> Αναίρεση πληρωμής</button></form> : null) : (
                <div className="pay-acts">
                  <Link className="btn sm ok" href={`${base}?plirothike=${p.id}#pay`}><Icon n="check" s={16} /> Πληρώθηκε</Link>
                  {!p.parts ? <Link className="btn ghost sm" href={`${base}?doseis=${p.id}#pay`}><Icon n="list" s={16} /> Σε δόσεις</Link> : null}
                  <Link className="btn ghost sm" href={`${base}?allagi=${p.id}#pay`}><Icon n="edit" s={16} /> Αλλαγή</Link>
                  <form action={deletePayment}><Pending /><input type="hidden" name="id" value={p.id} /><ConfirmSubmit className="btn ghost sm bkc-x" ariaLabel="Διαγραφή πληρωμής" label={<Icon n="trash" s={16} />} title="Διαγραφή πληρωμής;" confirm="Διαγραφή πληρωμής">Σβήνεται η πληρωμή <b>{eur(Number(p.amount))}</b> που οφείλεται {p.due_on === now ? "σήμερα" : fmtDate(p.due_on)}. Δεν θα εμφανίζεται στις οφειλές ούτε στις αναφορές.</ConfirmSubmit></form>
                </div>
              )}
            </li>
          );
        })}</ul>
      ) : !sp.neapliromi ? <p className="meta">Καμία πληρωμή ακόμα. Όταν ένας πελάτης ξεκινά, ανανεώνει ή αγοράζει κάτι εφάπαξ, η πληρωμή μπαίνει εδώ μόνη της· μπορείς να τη χωρίσεις σε δόσεις και να σημειώσεις πότε πληρώθηκε.</p> : null}
    </section>
  );
}
