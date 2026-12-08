import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { eur, JOB_KINDS } from "@/lib/cars";
import { durText } from "@/lib/biz";
import BizTabs from "@/components/BizTabs";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { deleteService, saveService } from "../actions";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Υπηρεσίες" };
const OK: Record<string, string> = { new: "Η υπηρεσία προστέθηκε.", edit: "Η υπηρεσία αποθηκεύτηκε.", del: "Η υπηρεσία διαγράφηκε." };
const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480];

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
  return (
    <>
      <BizTabs slug={biz.slug} />
      <h1>Υπηρεσίες</h1>
      {sp.ok && OK[sp.ok] && <p className="toast-msg">{OK[sp.ok]}</p>}
      {!open && <Notice error={sp.error} />}
      <div className="c-sec-h">
        <p className="meta" style={{ margin: 0 }}>Οι οδηγοί βλέπουν τις υπηρεσίες και τις τιμές στη σελίδα σου και κλείνουν ραντεβού σε αυτές. Η διάρκεια ορίζει πόση ώρα κρατάει το ραντεβού.</p>
        <Link className="btn" href="/epixeirisi/ypiresies?nea=1" scroll={false}><Icon n="plus" s={18} /> Υπηρεσία</Link>
      </div>
      {services.length ? (
        <ul className="svc-list">{services.map((s) => (
          <li key={s.id}>
            <div className="svc-t"><b>{s.name}</b><span className="meta">{label(s.kind)} · {durText(s.duration_min)}{s.at_customer ? " · στον χώρο του πελάτη" : ""}</span></div>
            <em>{Number(s.price) > 0 ? `από ${eur(Number(s.price))}` : "Κατόπιν εκτίμησης"}</em>
            <Link className="ibtn" href={`/epixeirisi/ypiresies?edit=${s.id}`} scroll={false} aria-label={`Επεξεργασία: ${s.name}`}><Icon n="edit" s={18} /></Link>
          </li>
        ))}</ul>
      ) : (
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
              <label htmlFor="name">Όνομα</label>
              <input id="name" name="name" required maxLength={80} defaultValue={editing?.name} placeholder="π.χ. Service με λάδια 5W-30" />
              <label htmlFor="kind">Είδος εργασίας <span className="opt">έτσι μπαίνει στο βιβλίο service του οδηγού</span></label>
              <select id="kind" name="kind" defaultValue={editing?.kind ?? kinds[0]?.[0]}>{kinds.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <div className="two">
                <div><label htmlFor="price">Τιμή από (€)</label><input id="price" name="price" inputMode="decimal" maxLength={10} defaultValue={editing && Number(editing.price) ? String(editing.price).replace(".", ",") : ""} placeholder="0 = κατόπιν εκτίμησης" /></div>
                <div><label htmlFor="duration_min">Διάρκεια</label>
                  <select id="duration_min" name="duration_min" defaultValue={editing?.duration_min ?? 60}>{DURATIONS.map((d) => <option key={d} value={d}>{durText(d)}</option>)}</select></div>
              </div>
              <label className="check"><input type="checkbox" name="at_customer" defaultChecked={editing?.at_customer} /> Γίνεται στον χώρο του πελάτη (π.χ. πλύσιμο στο σπίτι)</label>
              <button className="btn full lg">Αποθήκευση</button>
            </form>
            {editing && (
              <form action={deleteService} className="d-rm"><Pending /><input type="hidden" name="id" value={editing.id} />
                <button className="link-btn danger"><Icon n="trash" s={16} /> Διαγραφή υπηρεσίας</button></form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
