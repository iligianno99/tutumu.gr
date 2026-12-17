import Link from "next/link";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { deleteAccount, saveMarketing, saveNews } from "./actions";
import { fmtDate } from "@/lib/cars";
import { CUSTOMER_CRITERIA, RATING_MIN } from "@/lib/bookings";
import Stars from "@/components/Stars";

export const metadata: Metadata = { title: "Λογαριασμός" };
const ROLE = { owner: "Οδηγός", business: "Επιχείρηση", admin: "Διαχείριση" };
const OK: Record<string, string> = {
  "mk-on": "Θα λαμβάνεις προσφορές για τα αυτοκίνητά σου. Το πολύ 1 την εβδομάδα.",
  "mk-off": "Δεν θα λαμβάνεις προσφορές. Οι υπενθυμίσεις για τις λήξεις συνεχίζουν κανονικά.",
  "news-on": "Θα λαμβάνεις τα νέα του Tutumu με email.",
  "news-off": "Δεν θα λαμβάνεις τα νέα του Tutumu με email. Θα τα βλέπεις μόνο στις ειδοποιήσεις.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const p = (await getProfile())!;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: mk } = await supabase.from("profiles").select("marketing_opt_in, marketing_opt_in_at, news_opt_out").eq("id", p.id).single();
  const owner = p.role === "owner";
  // How businesses rate this driver as a customer: averages only, from RATING_MIN ratings up (my_customer_rating).
  const { data: myRating } = owner ? await supabase.rpc("my_customer_rating").maybeSingle() : { data: null };
  const mr = myRating as { rated: number; communication: number | null; payment: number | null } | null;
  return (
    <div className="acc">
      <h1>Λογαριασμός</h1>
      <Notice error={sp.error} info={sp.ok ? OK[sp.ok] : undefined} />

      <section className="panel">
        <h2>Στοιχεία</h2>
        {[["Όνομα", p.name], ["Email", p.email], ["Κινητό", p.phone], ["Ρόλος", ROLE[p.role]]].map(([k, v]) => (
          <p key={k} className="acc-row"><span className="meta">{k}</span><span>{v || "—"}</span></p>
        ))}
        <div className="row" style={{ marginTop: 12 }}>
          <Link className="btn ghost sm" href="/neos-kodikos">Αλλαγή κωδικού</Link>
          <form action={signOut}><Pending /><button className="btn ghost sm">Έξοδος</button></form>
        </div>
      </section>

      {owner && (
        <form action={saveMarketing} className="panel"><Pending />
          <h2>Προσφορές</h2>
          <label className="check">
            <input type="checkbox" name="marketing" defaultChecked={!!mk?.marketing_opt_in} />
            <span>Θέλω να λαμβάνω προσφορές από επιχειρήσεις για τα αυτοκίνητά μου (το πολύ 1 την εβδομάδα)</span>
          </label>
          <p className="meta">Οι επιχειρήσεις δεν βλέπουν ποτέ το όνομα, το email ή την πινακίδα σου. Τις υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service τις λαμβάνεις πάντα.
            {mk?.marketing_opt_in && mk.marketing_opt_in_at ? ` Ενεργό από ${fmtDate(mk.marketing_opt_in_at.slice(0, 10))}.` : ""}</p>
          <button className="btn sm">Αποθήκευση</button>
        </form>
      )}

      <form action={saveNews} className="panel"><Pending />
        <h2>Νέα του Tutumu</h2>
        <label className="check">
          <input type="checkbox" name="news" defaultChecked={!mk?.news_opt_out} />
          <span>Θέλω να λαμβάνω με email τα νέα και τις ενημερώσεις του Tutumu</span>
        </label>
        <p className="meta">Χωρίς αυτό τις βλέπεις μόνο στις ειδοποιήσεις της εφαρμογής. Τα email για λήξεις και ραντεβού έρχονται πάντα.</p>
        <button className="btn sm">Αποθήκευση</button>
      </form>

      {owner && (
        <section className="panel">
          <h2>Πώς σε αξιολογούν οι επιχειρήσεις</h2>
          {mr && mr.communication != null ? (
            <div className="acc-rate">{CUSTOMER_CRITERIA.map(([k, l]) => <p key={k} className="acc-row"><span className="meta">{l}</span><Stars value={Number(mr[k])} s={16} count={mr.rated} /></p>)}</div>
          ) : <p className="meta">{mr?.rated ? `Έχεις ${mr.rated} ${mr.rated === 1 ? "αξιολόγηση" : "αξιολογήσεις"}. ` : ""}Ο μέσος όρος φαίνεται από ${RATING_MIN} αξιολογήσεις και πάνω.</p>}
          <p className="meta">Μετά από εργασία, η επιχείρηση μπορεί να σε αξιολογήσει σε Συνεννόηση και Πληρωμή. Οι επιχειρήσεις όπου έχεις ραντεβού βλέπουν μόνο τον μέσο όρο, όχι ποιος έγραψε τι, μαζί με το πόσα ραντεβού σου ολοκληρώθηκαν. Αν κάτι δεν σου φαίνεται σωστό, γράψε μας στο hello@tutumu.gr.</p>
        </section>
      )}

      <section className="panel">
        <h2>Τα δεδομένα σου</h2>
        <p className="meta">Κατέβασε σε ένα αρχείο ό,τι έχεις στο Tutumu: στοιχεία, αυτοκίνητα, λήξεις, βιβλίο service και ειδοποιήσεις.</p>
        <a className="btn ghost sm" href="/logariasmos/dedomena" download><Icon n="receipt" s={16} /> Λήψη δεδομένων</a>
      </section>

      {p.role !== "admin" && (
        <form action={deleteAccount} id="diagrafi" className="panel danger-zone"><Pending />
          <h2>Διαγραφή λογαριασμού</h2>
          <p className="meta">Σβήνονται για πάντα ο λογαριασμός, τα αυτοκίνητα, οι λήξεις, το βιβλίο service και οι φωτογραφίες{p.role === "business" ? ", καθώς και η σελίδα της επιχείρησης" : ""}. Δεν αναιρείται. Αν θες, κατέβασε πρώτα τα δεδομένα σου.</p>
          <label htmlFor="confirm">Γράψε <b>ΔΙΑΓΡΑΦΗ</b> για να επιβεβαιώσεις</label>
          <input id="confirm" name="confirm" required autoComplete="off" pattern="\s*[ΔδΔ][ΙιΊί][ΑαΆά][ΓγΓ][ΡρΡ][ΑαΆά][ΦφΦ][ΗηΉή]\s*" data-err="Γράψε ΔΙΑΓΡΑΦΗ για να επιβεβαιώσεις." />
          <button className="btn danger-btn">Διαγραφή λογαριασμού</button>
        </form>
      )}
    </div>
  );
}
