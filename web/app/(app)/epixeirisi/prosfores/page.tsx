import type { Metadata } from "next";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, today } from "@/lib/cars";
import { addDays } from "@/lib/bookings";
import BizTabs from "@/components/BizTabs";
import BrandPicker from "@/components/BrandPicker";
import DateInput from "@/components/DateInput";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { deletePromo, savePromo } from "../actions";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Προσφορές" };
const OK: Record<string, string> = { new: "Η προσφορά δημοσιεύτηκε.", edit: "Η προσφορά αποθηκεύτηκε.", del: "Η προσφορά διαγράφηκε." };
type Promo = { id: string; title: string; description: string; brands: string[]; valid_until: string; created_at: string };

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; nea?: string; edit?: string }> }) {
  const me = await requireRole("business");
  const [data, sp] = await Promise.all([getMyBusiness(me.id), searchParams]);
  if (!data) redirect("/epixeirisi");
  const { biz } = data;
  const supabase = await createClient();
  const { data: rows } = await supabase.from("promotions").select("id, title, description, brands, valid_until, created_at")
    .eq("business_id", biz.id).order("valid_until", { ascending: false });
  const promos = (rows ?? []) as Promo[];
  const d0 = today();
  const live = promos.filter((p) => p.valid_until >= d0), old = promos.filter((p) => p.valid_until < d0).slice(0, 10);
  const editing = sp.edit ? promos.find((p) => p.id === sp.edit) : undefined;
  const open = !!sp.nea || !!editing;
  const who = (b: string[]) => (b.length ? b.join(", ") : "Όλες οι μάρκες");
  const item = (p: Promo, past = false) => (
    <li key={p.id} className={past ? "past" : undefined}>
      <span className="of-ic" aria-hidden><Icon n="percent" s={18} /></span>
      <div className="of-t"><b>{p.title}</b>{p.description && <span>{p.description}</span>}
        <small><Icon n="car" s={14} /> {who(p.brands)} · {past ? "έληξε" : "έως"} {fmtDate(p.valid_until)}</small></div>
      <Link className="ibtn" href={`/epixeirisi/prosfores?edit=${p.id}`} scroll={false} aria-label={`Επεξεργασία: ${p.title}`}><Icon n="edit" s={18} /></Link>
    </li>
  );
  return (
    <>
      <BizTabs slug={biz.slug} />
      <h1>Προσφορές</h1>
      {sp.ok && OK[sp.ok] && <p className="toast-msg">{OK[sp.ok]}</p>}
      {!open && <Notice error={sp.error} />}
      <div className="c-sec-h">
        <p className="meta" style={{ margin: 0 }}>Οι προσφορές φαίνονται στη σελίδα σου και στο Γκαράζ των οδηγών με αυτοκίνητο της μάρκας που διαλέγεις. Ο οδηγός πατάει και βλέπει τη σελίδα σου για ραντεβού.</p>
        <Link className="btn" href="/epixeirisi/prosfores?nea=1" scroll={false}><Icon n="plus" s={18} /> Προσφορά</Link>
      </div>
      {biz.status !== "active" && <p className="of-note"><Icon n="info" s={16} /> Η σελίδα σου δεν έχει εγκριθεί ακόμα: οι οδηγοί θα βλέπουν τις προσφορές μόλις εγκριθεί.</p>}
      {live.length ? <ul className="of-list">{live.map((p) => item(p))}</ul> : (
        <div className="empty-b"><Icon n="percent" s={30} /><p><b>Δεν έχεις ενεργή προσφορά.</b> Π.χ. «Service με λάδια -20% για Toyota» ή «Δωρεάν έλεγχος φρένων με κάθε service». Φαίνεται σε όλους τους οδηγούς με αυτό το αυτοκίνητο.</p></div>
      )}
      {old.length > 0 && <><h2 className="of-h">Έληξαν</h2><ul className="of-list">{old.map((p) => item(p, true))}</ul></>}

      {open && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="of-h">
          <Link href="/epixeirisi/prosfores" className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="of-h">{editing ? "Επεξεργασία προσφοράς" : "Νέα προσφορά"}</h2><Link className="ibtn dark" href="/epixeirisi/prosfores" aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
            <Notice error={sp.error} />
            <form action={savePromo} className="job-f"><Pending />
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <label htmlFor="title">Τίτλος</label>
              <input id="title" name="title" required maxLength={80} defaultValue={editing?.title} placeholder="π.χ. Service με λάδια -20%" />
              <label htmlFor="description">Λεπτομέρειες <span className="opt">προαιρετικό</span></label>
              <textarea id="description" name="description" rows={3} maxLength={300} defaultValue={editing?.description} placeholder="π.χ. Λάδια, φίλτρο λαδιού και έλεγχος 20 σημείων. Με ραντεβού." />
              <label>Για ποια αυτοκίνητα</label>
              <BrandPicker name="brands" defaultValue={editing?.brands ?? []} />
              <label htmlFor="valid_until">Ισχύει έως</label>
              <DateInput id="valid_until" name="valid_until" required min={d0} max={addDays(d0, 183)} defaultValue={editing?.valid_until ?? (editing && editing.valid_until < d0 ? "" : addDays(d0, 30))} />
              <button className="btn full lg">{editing ? "Αποθήκευση" : "Δημοσίευση"}</button>
            </form>
            {editing && (
              <form action={deletePromo} className="d-rm"><Pending /><input type="hidden" name="id" value={editing.id} />
                <ConfirmSubmit className="link-btn danger" label={<><Icon n="trash" s={16} /> Διαγραφή προσφοράς</>} title="Διαγραφή προσφοράς;" confirm="Διαγραφή προσφοράς">Η προσφορά <b>{editing.title}</b> φεύγει αμέσως από τη σελίδα σου και από τις προσφορές που βλέπουν οι οδηγοί.</ConfirmSubmit></form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
