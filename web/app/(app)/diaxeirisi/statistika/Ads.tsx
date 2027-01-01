import Icon from "@/components/Icon";
import DateInput from "@/components/DateInput";
import Pending from "@/components/Pending";
import Notice from "@/components/Notice";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import SourceIcon from "@/components/SourceIcon";
import { fmtDate } from "@/lib/cars";
import { addSpend, deleteSpend, testMeta } from "./actions";

// «Διαφημίσεις» (migration 145): per paid campaign visits, sign-ups, spend typed in by the admin and cost per sign-up;
// the Meta Conversions API line says how many sign-ups from a Meta ad click reached Meta (lib/metaCapi.ts).
export type AdsData = {
  rows: { campaign: string; source: string | null; platform: string | null; visits: number; signups: number; fb_click: number; spend: number }[];
  meta: { click: number; sent: number; failed: number; last: string | null };
  spend: { id: string; campaign: string; platform: string; amount: number; from: string; to: string }[] | null;
};
const PLAT: Record<string, string> = { meta: "Meta (Facebook, Instagram)", google: "Google", tiktok: "TikTok", other: "Άλλο" };
const PLAT_SRC: Record<string, string> = { meta: "facebook", google: "google", tiktok: "tiktok" };
const eur = (n: number) => new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR", maximumFractionDigits: n < 100 ? 2 : 0 }).format(n);

export default function Ads({ d, capiOn, err, ok, msg, today }: { d: AdsData; capiOn: boolean; err?: string; ok?: string; msg?: string; today: string }) {
  const tot = d.rows.reduce((a, r) => ({ v: a.v + r.visits, s: a.s + r.signups, e: a.e + Number(r.spend) }), { v: 0, s: 0, e: 0 });
  return (
    <section className="panel ads">
      <h2>Διαφημίσεις</h2>
      <p className="meta">Καμπάνιες με utm_medium «paid_social» ή «cpc» (ή με ποσό παρακάτω): επισκέψεις, εγγραφές και κόστος ανά εγγραφή. Χωρίς cookies: η εγγραφή πιστώνεται στην πρώτη επαφή των 30 ημερών.</p>
      <Notice error={err} info={ok === "1" ? "Το ποσό αποθηκεύτηκε." : ok === "2" ? "Το ποσό σβήστηκε." : ok === "3" ? msg : undefined} />
      <div className="ads-sum">
        <div><b>{eur(tot.e)}</b><small>ξοδεύτηκαν</small></div>
        <div><b>{tot.v}</b><small>επισκέψεις</small></div>
        <div><b>{tot.s}</b><small>εγγραφές{tot.v ? ` (${Math.round((100 * tot.s) / tot.v)}%)` : ""}</small></div>
        <div><b>{tot.s && tot.e ? eur(tot.e / tot.s) : "—"}</b><small>ανά εγγραφή</small></div>
      </div>
      {d.rows.length ? (
        <ul className="ads-list">{d.rows.map((r) => (
          <li key={r.campaign}>
            <span className="ads-n"><SourceIcon source={r.source ?? (r.platform ? PLAT_SRC[r.platform] : null)} channel="paid_social" /><span>{r.campaign}<small>{r.source ?? (r.platform ? PLAT[r.platform] : "")}</small></span></span>
            <span className="ads-f"><span><b>{eur(Number(r.spend))}</b>ποσό</span><span><b>{r.visits}</b>επισκέψεις</span><span><b>{r.signups}</b>εγγραφές</span><span><b>{r.signups && Number(r.spend) ? eur(Number(r.spend) / r.signups) : "—"}</b>ανά εγγραφή</span></span>
          </li>))}
        </ul>
      ) : <p className="meta">Καμία καμπάνια ακόμα σε αυτό το διάστημα.</p>}

      <details className="ads-tech">
        <summary><Icon n="wrench" s={16} /> Τεχνικές ρυθμίσεις <small>{capiOn ? "Meta: ενεργή" : "Meta: δεν έχει στηθεί"}</small></summary>
        <h3><Icon n="link" s={16} /> Σύνδεση με τη Meta (Conversions API)</h3>
      {capiOn ? (
        <p className="ads-capi on"><Icon n="check" s={16} /><span>Ενεργή. Από κλικ σε διαφήμιση Meta ήρθαν <b>{d.meta.click}</b> εγγραφές· στάλθηκαν στη Meta <b>{d.meta.sent}</b>{d.meta.failed ? <>, απέτυχαν <b>{d.meta.failed}</b></> : null}.{d.meta.last ? ` Τελευταία αποστολή ${fmtDate(d.meta.last.slice(0, 10))}.` : ""} Μία εγγραφή στέλνεται όταν επιβεβαιωθεί ο λογαριασμός.</span></p>
      ) : null}
      {capiOn ? (
        <details className="ads-add">
          <summary><Icon n="spark" s={16} /> Στείλε δοκιμή στη Meta</summary>
          <form action={testMeta} className="ads-form"><Pending />
            <div><label htmlFor="ads-tc">Κωδικός από Events Manager → Tutumu Site → Test events</label><input id="ads-tc" name="code" required pattern="TEST[A-Za-z0-9]{1,20}" placeholder="TEST12345" autoComplete="off" data-err="Ξεκινά με TEST" /></div>
            <button className="btn ok" type="submit"><Icon n="spark" s={16} /> Στείλε 2 δοκιμές</button>
          </form>
          <p className="meta">Στέλνει ένα «Εγγραφή οδηγού» και ένα «Εγγραφή επιχείρησης» μόνο στο Test events. Δεν μετράνε στις διαφημίσεις και δεν φτιάχνουν λογαριασμό.</p>
        </details>
      ) : (
        <p className="ads-capi"><Icon n="info" s={16} /><span>Δεν έχει στηθεί. Στο Vercel χρειάζονται <code>META_PIXEL_ID</code> και <code>META_CAPI_TOKEN</code> (Events Manager → Dataset → Settings → Conversions API → Generate access token). Μέχρι τότε οι εγγραφές μετράνε μόνο εδώ.{d.meta.click ? ` Περιμένουν ${d.meta.click} εγγραφές από κλικ διαφήμισης.` : ""}</span></p>
      )}
      </details>

      <details className="ads-add" open={Boolean(err)}>
        <summary><Icon n="plus" s={16} /> Πρόσθεσε ποσό που ξόδεψες</summary>
        <form action={addSpend} className="ads-form"><Pending />
          <div><label htmlFor="ads-c">Καμπάνια (utm_campaign)</label><input id="ads-c" name="campaign" required pattern="[A-Za-z0-9_.\-]{1,80}" placeholder="π.χ. ads-kteo-feb" data-err="Λατινικά, αριθμοί, - _ ." /></div>
          <div><label htmlFor="ads-p">Πλατφόρμα</label><select id="ads-p" name="platform" defaultValue="meta">{Object.entries(PLAT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div><label htmlFor="ads-a">Ποσό (€)</label><input id="ads-a" name="amount" required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" placeholder="35,50" /></div>
          <div><label htmlFor="ads-f">Από</label><DateInput id="ads-f" name="from" required max={today} /></div>
          <div><label htmlFor="ads-t">Έως</label><DateInput id="ads-t" name="to" max={today} /></div>
          <button className="btn ok" type="submit"><Icon n="check" s={16} /> Αποθήκευση</button>
        </form>
        <p className="meta">Το ποσό μοιράζεται ανά μέρα, οπότε κάθε διάστημα στα Στατιστικά δείχνει το κομμάτι του. Πάρε το από το Ads Manager (στήλη «Ποσό που δαπανήθηκε»).</p>
      </details>
      {d.spend?.length ? (
        <ul className="ads-sp">{d.spend.map((x) => (
          <li key={x.id}><span><b>{eur(Number(x.amount))}</b> · {x.campaign}<small>{PLAT[x.platform] ?? x.platform} · {fmtDate(x.from)}{x.to !== x.from ? ` έως ${fmtDate(x.to)}` : ""}</small></span>
            <form action={deleteSpend}><Pending /><input type="hidden" name="id" value={x.id} />
              <ConfirmSubmit className="btn no sm" ariaLabel="Διαγραφή ποσού" label={<Icon n="trash" s={16} />} title="Διαγραφή ποσού;" confirm="Διαγραφή ποσού" cancel="Το κρατάω">Σβήνεται το ποσό <b>{eur(Number(x.amount))}</b> της καμπάνιας <b>{x.campaign}</b> ({fmtDate(x.from)}). Οι επισκέψεις και οι εγγραφές μένουν.</ConfirmSubmit>
            </form></li>))}
        </ul>
      ) : null}
    </section>
  );
}
