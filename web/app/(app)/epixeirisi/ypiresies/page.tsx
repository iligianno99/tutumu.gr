import type { Metadata } from "next";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { eur, JOB_ICON, JOB_KINDS } from "@/lib/cars";
import { durText } from "@/lib/biz";
import BizTabs from "@/components/BizTabs";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { deleteService, moveService, saveService } from "../actions";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Υπηρεσίες" };
const OK: Record<string, string> = { new: "Η υπηρεσία προστέθηκε.", edit: "Η υπηρεσία αποθηκεύτηκε.", del: "Η υπηρεσία διαγράφηκε." };
const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480];
const QUICK_DUR = [30, 60, 90, 120];

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; nea?: string; edit?: string }> }) {
  const me = await requireRole("business");
  const [data, sp] = await Promise.all([getMyBusiness(me.id), searchParams]);
  if (!data) redirect("/epixeirisi");
  const { biz, services } = data;
  const supabase = await createClient();
  const { data: allowed } = await supabase.from("business_type_kinds").select("kind").in("business_type", biz.types.length ? biz.types : ["Γενικό συνεργείο"]);
  const kinds = JOB_KINDS.filter(([k]) => (allowed ?? []).some((a) => a.kind === k));
  const editing = sp.edit ? services.find((s) => s.id === sp.edit) : undefined;
  const open = !!sp.nea || !!editing;
  const label = (k: string) => JOB_KINDS.find(([x]) => x === k)?.[1] ?? "";
  // Groups by job kind, in the order of each kind's first service (the order drivers see).
  const groups: { kind: string; items: typeof services }[] = [];
  for (const s of services) { const g = groups.find((x) => x.kind === s.kind); if (g) g.items.push(s); else groups.push({ kind: s.kind, items: [s] }); }
  const dur = editing?.duration_min ?? 60, durOther = !QUICK_DUR.includes(dur);
  const quote = !!editing && !(Number(editing.price) > 0);
  const kindNow = editing?.kind ?? kinds[0]?.[0];
  return (
    <>
      <BizTabs slug={biz.slug} />
      <h1>Υπηρεσίες</h1>
      {sp.ok && OK[sp.ok] && <p className="toast-msg">{OK[sp.ok]}</p>}
      {!open && <Notice error={sp.error} />}
      <p className="meta svc-intro"><Icon n="info" s={15} /> <span>Οι οδηγοί βλέπουν τις υπηρεσίες με αυτή τη σειρά στη σελίδα σου και κλείνουν ραντεβού σε αυτές.</span></p>
      <Link className="btn svc-add" href="/epixeirisi/ypiresies?nea=1" scroll={false}><Icon n="plus" s={18} /> Νέα υπηρεσία</Link>
      {groups.length ? groups.map((g) => (
        <section key={g.kind} className="svc-g">
          <h2 className="svc-gh"><span className="svc-ic"><Icon n={JOB_ICON[g.kind] ?? "tag"} s={18} /></span>{label(g.kind) || "Άλλη εργασία"}<small>{g.items.length}</small></h2>
          <ul className="svc-list">{g.items.map((s, i) => (
            <li key={s.id} id={`s-${s.id}`}>
              <div className="svc-t"><b>{s.name}</b>
                <span className="svc-tags">
                  <span className="svc-tag strong"><Icon n="euro" s={14} />{Number(s.price) > 0 ? `από ${eur(Number(s.price))}` : "Κατόπιν εκτίμησης"}</span>
                  <span className="svc-tag"><Icon n="clock" s={14} />{durText(s.duration_min)}</span>
                  {s.at_customer ? <span className="svc-tag"><Icon n="pin" s={14} />Στον χώρο του πελάτη</span> : null}
                </span>
              </div>
              <div className="svc-ord">
                <form action={moveService}><Pending /><input type="hidden" name="id" value={s.id} /><input type="hidden" name="dir" value="up" />
                  <button className="ibtn" disabled={i === 0} aria-label={`Πιο πάνω: ${s.name}`}><Icon n="chevron" s={18} /></button></form>
                <form action={moveService}><Pending /><input type="hidden" name="id" value={s.id} /><input type="hidden" name="dir" value="down" />
                  <button className="ibtn down" disabled={i === g.items.length - 1} aria-label={`Πιο κάτω: ${s.name}`}><Icon n="chevron" s={18} /></button></form>
              </div>
              <Link className="ibtn" href={`/epixeirisi/ypiresies?edit=${s.id}`} scroll={false} aria-label={`Επεξεργασία: ${s.name}`}><Icon n="edit" s={18} /></Link>
            </li>
          ))}</ul>
        </section>
      )) : (
        <div className="empty-b"><Icon n="wrench" s={30} /><p><b>Δεν έχεις βάλει υπηρεσίες ακόμα.</b> Πρόσθεσε τις πιο συχνές (π.χ. service, λάδια, διάγνωση) με μια ενδεικτική τιμή. Οι οδηγοί προτιμούν σελίδες με τιμές.</p></div>
      )}

      {open && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="svc-h">
          <Link href="/epixeirisi/ypiresies" className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="svc-h">{editing ? "Επεξεργασία υπηρεσίας" : "Νέα υπηρεσία"}</h2><Link className="ibtn dark" href="/epixeirisi/ypiresies" aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
            <Notice error={sp.error} />
            <form action={saveService} className="job-f"><Pending />
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <label htmlFor="name"><Icon n="note" s={17} /> Όνομα</label>
              <input id="name" name="name" required maxLength={80} defaultValue={editing?.name} placeholder="π.χ. Service με λάδια 5W-30" />
              <fieldset className="svc-fs"><legend><Icon n="wrench" s={17} /> Είδος εργασίας <span className="opt">έτσι μπαίνει στο βιβλίο service</span></legend>
                <div className="svc-pick kinds">{kinds.map(([k, l]) => (
                  <label key={k}><input type="radio" name="kind" value={k} defaultChecked={k === kindNow} required /><span><Icon n={JOB_ICON[k] ?? "tag"} s={18} />{l}</span></label>
                ))}</div>
              </fieldset>
              <fieldset className="svc-fs"><legend><Icon n="clock" s={17} /> Διάρκεια <span className="opt">πόση ώρα κρατάει το ραντεβού</span></legend>
                <div className="svc-pick dur">
                  {QUICK_DUR.map((d) => <label key={d}><input type="radio" name="duration_min" value={d} defaultChecked={!durOther && d === dur} /><span>{durText(d)}</span></label>)}
                  <label><input type="radio" name="duration_min" value="other" defaultChecked={durOther} /><span>Άλλη</span></label>
                  <select className="svc-other" name="duration_other" defaultValue={durOther ? dur : 180} aria-label="Άλλη διάρκεια">{DURATIONS.map((d) => <option key={d} value={d}>{durText(d)}</option>)}</select>
                </div>
              </fieldset>
              <fieldset className="svc-fs"><legend><Icon n="euro" s={17} /> Τιμή</legend>
                <div className="svc-pick price">
                  <label><input type="radio" name="price_mode" value="from" defaultChecked={!quote} /><span>Τιμή από</span></label>
                  <label><input type="radio" name="price_mode" value="quote" defaultChecked={quote} /><span>Κατόπιν εκτίμησης</span></label>
                  <div className="svc-price"><input id="price" name="price" inputMode="decimal" maxLength={10} aria-label="Τιμή από (€)" defaultValue={editing && Number(editing.price) ? String(editing.price).replace(".", ",") : ""} placeholder="π.χ. 80" /><span>€</span></div>
                </div>
              </fieldset>
              <label className="check svc-cust"><input type="checkbox" name="at_customer" defaultChecked={editing?.at_customer} /> <span><Icon n="pin" s={17} /> Γίνεται στον χώρο του πελάτη (π.χ. πλύσιμο στο σπίτι)</span></label>
              <button className="btn full lg">Αποθήκευση</button>
            </form>
            {editing && (
              <form action={deleteService} className="d-rm"><Pending /><input type="hidden" name="id" value={editing.id} />
                <ConfirmSubmit className="link-btn danger" label={<><Icon n="trash" s={16} /> Διαγραφή υπηρεσίας</>} title="Διαγραφή υπηρεσίας;" confirm="Διαγραφή υπηρεσίας">Η υπηρεσία <b>{editing.name}</b> φεύγει από τη σελίδα σου και οι οδηγοί δεν θα μπορούν να την κλείσουν. Τα ραντεβού που έχουν ήδη κλειστεί μένουν.</ConfirmSubmit></form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
