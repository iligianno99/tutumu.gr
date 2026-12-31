import Link from "next/link";
import Pending from "@/components/Pending";
import type { Tpl } from "@/lib/emailTemplates";
import { saveSmsMode, setupSmsHook } from "./actions";

// «SMS» tab: who gets SMS (sms_settings.mode), which texts have one, and every SMS of the last 30 days (sms_log, migration 124).
export type SmsRow = { id: string; created_at: string; name: string; tpl: string; phone: string; body: string; status: string; reason: string; sent_at: string | null; clicked_at: string | null; delivery?: string | null; retry_of?: string | null };

export type SmsPerson = { id: string; name: string; role: string; business: string | null; has_mobile: boolean; opt_out: boolean; changed_at: string | null; sms_sent: number; last_sms: string | null };

const MODES: [string, string, string][] = [
  ["off", "Κλειστά", "Δεν ετοιμάζεται κανένα SMS."],
  ["admin", "Μόνο σε μένα", "Δοκιμή: φεύγουν μόνο στο δικό σου κινητό. Τα υπόλοιπα καταγράφονται ως «Δεν στάλθηκε», για να βλέπεις τι θα έφευγε."],
  ["all", "Σε όλους", "Φεύγουν κανονικά σε οδηγούς, επιχειρήσεις και πελάτες χωρίς λογαριασμό, 09:00–21:00 (η στάθμευση πάντα)."],
];
const ST: Record<string, [string, string]> = {
  queued: ["Σε αναμονή", ""], sending: ["Στέλνεται", ""], sent: ["Στάλθηκε", "on"],
  no_credits: ["Χωρίς credits", "no"], failed: ["Απέτυχε", "no"], skipped: ["Δεν στάλθηκε", ""],
};
const DL: Record<string, [string, string]> = {
  delivered: ["Παραδόθηκε", "on"], soft_bounce: ["Soft bounce", "no"], hard_bounce: ["Hard bounce", "no"], failed: ["Δεν παραδόθηκε", "no"],
};
const when = (iso: string) => new Intl.DateTimeFormat("el-GR", { timeZone: "Europe/Athens", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
const hide = (p: string) => `${p.slice(2, 5)} ••• ${p.slice(-3)}`;

export default function Sms({ hook, mode, rows, tpls, people }: { hook: { ok: boolean; error?: string }; mode: string; rows: SmsRow[]; tpls: Tpl[]; people: SmsPerson[] }) {
  const label = (k: string) => tpls.find((t) => t.key === k)?.label ?? (k === "test" ? "Δοκιμή" : k);
  const withSms = tpls.filter((t) => t.sms);
  const sent = rows.filter((r) => r.status === "sent");
  return (
    <>
      <form action={saveSmsMode} className="panel">
        <Pending />
        <h2>Ποιοι λαμβάνουν SMS</h2>
        {MODES.map(([k, l, d]) => (
          <label key={k} className="check acc-opt" style={{ marginBottom: 8 }}>
            <input type="radio" name="mode" value={k} defaultChecked={mode === k} />
            <span><b>{l}</b><br /><small className="meta">{d}</small></span>
          </label>
        ))}
        <button className="btn sm">Αποθήκευση</button>
        <div className="sms-hook">
          {hook.ok
            ? <p className="meta">✅ Αναφορές παράδοσης ενεργές: κάθε SMS δείχνει «Παραδόθηκε» ή bounce. Σε soft bounce (κλειστό κινητό, χωρίς σήμα) ξαναστέλνεται αυτόματα μία φορά, 2 ώρες μετά (09:00–21:00).</p>
            : <p className="meta">Οι αναφορές παράδοσης δεν είναι ενεργές{hook.error ? ` (${hook.error})` : ""}: βλέπεις μόνο ότι το Brevo δέχτηκε το SMS. <button className="btn sm" formAction={setupSmsHook} formNoValidate>Ενεργοποίηση αναφορών</button></p>}
        </div>
        <p className="meta">Αποστολή μέσω Brevo (αποστολέας «Tutumu»), με τα SMS credits του λογαριασμού. Αν τελειώσουν, τα SMS γράφονται «Χωρίς credits» και τα email φεύγουν κανονικά. Ο οδηγός τα κλείνει από τον Λογαριασμό του.</p>
      </form>

      <People people={people} />

      <section className="panel">
        <h2>Μηνύματα με SMS ({withSms.length})</h2>
        <p className="meta">Το κείμενο του SMS αλλάζει μέσα σε κάθε μήνυμα, στην καρτέλα «Κείμενα». Οι λήξεις στέλνουν SMS μόνο την τελευταία εβδομάδα και μετά τη λήξη, το πολύ 1 τη μέρα ανά οδηγό.</p>
        <ul className="tpl-list">{withSms.map((t) => (
          <li key={t.key}><Link href={`/diaxeirisi/minimata/${t.key}`} className="tpl-row"><span className="tpl-t"><b>{t.label}</b><em>«{t.sms}»</em></span></Link></li>
        ))}</ul>
      </section>

      <section className="panel">
        <h2>Τελευταίες 30 μέρες</h2>
        <p className="meta">{rows.length ? `${rows.length} SMS · ${sent.length} στάλθηκαν · ${sent.filter((r) => r.clicked_at).length} πάτησαν τον σύνδεσμο` : "Δεν έχει ετοιμαστεί ακόμα κανένα SMS."}</p>
        {rows.length > 0 && (
          <div style={{ overflowX: "auto" }}>
            <table className="adm-coh">
              <thead><tr><th>Πότε</th><th>Προς</th><th>Μήνυμα</th><th>Κατάσταση</th></tr></thead>
              <tbody>{rows.map((r) => {
                const [l, c] = ST[r.status] ?? [r.status, ""];
                return (
                  <tr key={r.id}>
                    <td>{when(r.created_at)}</td>
                    <td>{r.name || "—"}<br /><small className="meta">{hide(r.phone)}</small></td>
                    <td><b>{label(r.tpl)}</b><br /><small>{r.body}</small></td>
                    <td><span className={`tpl-tag ${c}`}>{l}</span>{r.delivery && DL[r.delivery] && <span className={`tpl-tag ${DL[r.delivery][1]}`}>{DL[r.delivery][0]}</span>}{r.retry_of && <span className="tpl-tag">Επανάληψη</span>}{r.clicked_at && <span className="tpl-tag on">Πάτησε</span>}{r.reason && <><br /><small className="meta">{r.reason}</small></>}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

// Who gets SMS: on (mobile and not closed), closed by the user (with when), no Greek mobile. Drivers and businesses, real accounts only.
function People({ people }: { people: SmsPerson[] }) {
  const groups: [string, string, SmsPerson[], boolean][] = [
    ["off", "Τα έκλεισαν", people.filter((p) => p.opt_out), true],
    ["on", "Ενεργά", people.filter((p) => !p.opt_out && p.has_mobile), false],
    ["nomob", "Χωρίς κινητό", people.filter((p) => !p.opt_out && !p.has_mobile), false],
  ];
  const day = (iso: string) => new Intl.DateTimeFormat("el-GR", { timeZone: "Europe/Athens", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
  const count = (l: SmsPerson[], r: string) => l.filter((p) => p.role === r).length;
  return (
    <section className="panel">
      <h2>Ποιοι λαμβάνουν SMS</h2>
      <p className="meta">Οδηγοί και επιχειρήσεις. Το κλείνουν από τον Λογαριασμό τους (διακόπτης «SMS»). Οι πελάτες χωρίς λογαριασμό λαμβάνουν μόνο για τα ραντεβού τους.</p>
      {groups.map(([k, title, list, open]) => (
        <details key={k} open={open && list.length > 0} style={{ marginTop: 8 }}>
          <summary><b>{title}: {list.length}</b> <small className="meta">({count(list, "owner")} οδηγοί · {count(list, "business")} επιχειρήσεις)</small></summary>
          {list.length > 0 ? (
            <ul className="acc-list" style={{ marginTop: 6 }}>{list.map((p) => (
              <li key={p.id}>
                <Link href={`/diaxeirisi/xristes/${p.id}`} style={{ display: "contents" }}>
                  <span className="acc-k">{p.business ?? (p.name || "—")}<br /><small className="meta">{p.role === "business" ? `Επιχείρηση${p.name ? ` · ${p.name}` : ""}` : "Οδηγός"}</small></span>
                  <span className="acc-v"><small className="meta">{k === "off" && p.changed_at ? `Έκλεισε ${day(p.changed_at)}` : p.sms_sent ? `${p.sms_sent} SMS${p.last_sms ? ` · τελευταίο ${day(p.last_sms)}` : ""}` : k === "on" ? "Κανένα SMS ακόμα" : ""}</small></span>
                </Link>
              </li>
            ))}</ul>
          ) : <p className="meta">Κανείς.</p>}
        </details>
      ))}
    </section>
  );
}
