import Link from "next/link";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import Icon from "@/components/Icon";
import ThemePick from "@/components/ThemePick";
import Notice from "@/components/Notice";
import InlineSave from "@/components/InlineSave";
import Pending from "@/components/Pending";
import { deleteAccount, saveMarketing, saveNews, saveSms } from "./actions";
import { fmtDate } from "@/lib/cars";
import { CUSTOMER_CRITERIA, RATING_MIN, type Trust } from "@/lib/bookings";
import DriverTrust from "@/components/DriverTrust";
import Stars from "@/components/Stars";

export const metadata: Metadata = { title: "Λογαριασμός" };
const ROLE = { owner: "Οδηγός", business: "Επιχείρηση", admin: "Διαχείριση" };
const OK: Record<string, string> = {
  "mk-on": "Θα λαμβάνεις προσφορές για τα αυτοκίνητά σου. Το πολύ 1 την εβδομάδα.",
  "mk-off": "Δεν θα λαμβάνεις προσφορές. Οι υπενθυμίσεις για τις λήξεις συνεχίζουν κανονικά.",
  "news-on": "Θα λαμβάνεις τα νέα του Tutumu με email.",
  "news-off": "Δεν θα λαμβάνεις τα νέα του Tutumu με email. Θα τα βλέπεις μόνο στις ειδοποιήσεις.",
};

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const p = (await getProfile())!;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: mk } = await supabase.from("profiles").select("marketing_opt_in, marketing_opt_in_at, news_opt_out, sms_opt_out").eq("id", p.id).single();
  const owner = p.role === "owner";
  // How businesses rate this driver as a customer: averages only, from RATING_MIN ratings up (my_customer_rating).
  const { data: myRating } = owner ? await supabase.rpc("my_customer_rating").maybeSingle() : { data: null };
  const mr = myRating as { rated: number; communication: number | null; payment: number | null } | null;
  // The same reliability counts the businesses see (my_trust).
  const { data: myTrust } = owner ? await supabase.rpc("my_trust").maybeSingle() : { data: null };
  const trust = myTrust ? ({ ...(myTrust as Trust), communication: null }) : undefined; // stars are shown below
  return (
    <div className="acc">
      <h1>Λογαριασμός</h1>
      <Notice error={sp.error} info={sp.ok ? OK[sp.ok] : undefined} />

      <div className="acc-grid"><div className="acc-col">
      <section className="panel acc-head">
        <span className="acc-av" aria-hidden="true">{initials(p.name || p.email)}</span>
        <div><b>{p.name || "—"}</b><span className="acc-mail">{p.email}</span><span className="acc-role"><Icon n={p.role === "business" ? "store" : p.role === "admin" ? "shield" : "car"} s={14} /> {ROLE[p.role]}</span></div>
      </section>

      <section className="panel">
        <h2><Icon n="user" s={20} /> Στοιχεία</h2>
        <ul className="acc-list">
          {([["user", "Όνομα", p.name], ["mail", "Email", p.email], ["phone", "Κινητό", p.phone]] as const).map(([i, k, v]) => (
            <li key={k}><span className="acc-ic"><Icon n={i} s={18} /></span><span className="acc-k">{k}</span><span className="acc-v">{v || "—"}</span></li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2><Icon n="contrast" s={20} /> Εμφάνιση</h2>
        <p className="meta">Φωτεινό ή σκούρο θέμα. «Αυτόματο» ακολουθεί τη ρύθμιση της συσκευής σου. Ισχύει σε αυτή τη συσκευή.</p>
        <ThemePick />
      </section>
      <section className="panel">
        <h2><Icon n="shield" s={20} /> Σύνδεση</h2>
        <ul className="acc-list acc-links">
          <li><Link href="/neos-kodikos"><span className="acc-ic"><Icon n="redo" s={18} /></span><span className="acc-k">Αλλαγή κωδικού</span><Icon n="chevron" s={18} /></Link></li>
          <li><form action={signOut}><Pending /><button><span className="acc-ic"><Icon n="logout" s={18} /></span><span className="acc-k">Έξοδος</span><Icon n="chevron" s={18} /></button></form></li>
        </ul>
      </section>

      <section className="panel acc-data">
        <h2><Icon n="receipt" s={20} /> Τα δεδομένα σου</h2>
        <p className="meta">Κατέβασε σε ένα αρχείο ό,τι έχεις στο Tutumu: στοιχεία, αυτοκίνητα, λήξεις, βιβλίο service και ειδοποιήσεις.</p>
        <a className="btn ghost sm" href="/logariasmos/dedomena" download><Icon n="receipt" s={16} /> Λήψη δεδομένων</a>
      </section>

      {p.role !== "admin" && (
        <form action={deleteAccount} id="diagrafi" className="panel danger-zone"><Pending />
          <h2><Icon n="trash" s={20} /> Διαγραφή λογαριασμού</h2>
          <p className="meta">Σβήνονται για πάντα ο λογαριασμός, τα αυτοκίνητα, οι λήξεις, το βιβλίο service και οι φωτογραφίες{p.role === "business" ? ", καθώς και η σελίδα της επιχείρησης" : ""}. Δεν αναιρείται. Αν θες, κατέβασε πρώτα τα δεδομένα σου.</p>
          <label htmlFor="confirm">Γράψε <b>ΔΙΑΓΡΑΦΗ</b> για να επιβεβαιώσεις</label>
          <input id="confirm" name="confirm" required autoComplete="off" pattern="\s*[ΔδΔ][ΙιΊί][ΑαΆά][ΓγΓ][ΡρΡ][ΑαΆά][ΦφΦ][ΗηΉή]\s*" data-err="Γράψε ΔΙΑΓΡΑΦΗ για να επιβεβαιώσεις." />
          <button className="btn full danger-btn">Διαγραφή λογαριασμού</button>
        </form>
      )}
      </div><div className="acc-col">
      {owner && (
        <InlineSave action={saveMarketing} className="panel">
          <h2><Icon n="percent" s={20} /> Προσφορές</h2>
          <label className="check acc-opt">
            <input type="checkbox" name="marketing" defaultChecked={!!mk?.marketing_opt_in} />
            <span>Θέλω να λαμβάνω προσφορές από επιχειρήσεις για τα αυτοκίνητά μου (το πολύ 1 την εβδομάδα)</span>
          </label>
          <p className="meta acc-note"><Icon n="info" s={15} /> <span>Οι επιχειρήσεις δεν βλέπουν ποτέ το όνομα, το email ή την πινακίδα σου. Τις υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service τις λαμβάνεις πάντα.
            {mk?.marketing_opt_in && mk.marketing_opt_in_at ? ` Ενεργό από ${fmtDate(mk.marketing_opt_in_at.slice(0, 10))}.` : ""}</span></p>
        </InlineSave>
      )}

      <InlineSave action={saveNews} className="panel">
        <h2><Icon n="mail" s={20} /> Νέα του Tutumu</h2>
        <label className="check acc-opt">
          <input type="checkbox" name="news" defaultChecked={!mk?.news_opt_out} />
          <span>Θέλω να λαμβάνω με email τα νέα και τις ενημερώσεις του Tutumu</span>
        </label>
        <p className="meta acc-note"><Icon n="bell" s={15} /> <span>Χωρίς αυτό τις βλέπεις μόνο στις ειδοποιήσεις της εφαρμογής. Τα email για λήξεις και ραντεβού έρχονται πάντα.</span></p>
      </InlineSave>

      {p.role !== "admin" && (
        <InlineSave action={saveSms} className="panel">
          <h2><Icon n="phone" s={20} /> SMS</h2>
          <label className="check acc-opt">
            <input type="checkbox" name="sms" defaultChecked={!mk?.sms_opt_out} />
            <span>{owner ? "Θέλω SMS για τα σημαντικά: λήξεις την τελευταία εβδομάδα, ραντεβού, πάρκινγκ" : "Θέλω SMS για νέα αιτήματα ραντεβού"}</span>
          </label>
          <p className="meta acc-note"><Icon n="info" s={15} /> <span>{p.phone ? "Στέλνονται στο κινητό σου, 09:00–21:00. Τα email και οι ειδοποιήσεις έρχονται πάντα." : "Πρόσθεσε κινητό για να λαμβάνεις SMS."}</span></p>
        </InlineSave>
      )}

      {owner && (
        <section className="panel">
          <h2><Icon n="star" s={20} /> Πώς σε αξιολογούν οι επιχειρήσεις</h2>
          {trust && <><p className="meta">Αυτό βλέπουν οι επιχειρήσεις όπου κλείνεις ραντεβού:</p><DriverTrust t={trust} self /></>}
          {mr && mr.communication != null && (
            <div className="acc-rate">{CUSTOMER_CRITERIA.map(([k, l]) => <p key={k} className="acc-row"><span className="meta">{l}</span><Stars value={Number(mr[k])} s={16} count={mr.rated} /></p>)}</div>
          )}
          <ul className="acc-pts">
            <li><Icon n="check" s={15} /> <span>Η ένδειξη βγαίνει μετά από 3 ραντεβού.</span></li>
            <li><Icon n="clock" s={15} /> <span>Ακύρωση λιγότερο από 24 ώρες πριν μετράει μισή.</span></li>
            <li><Icon n="star" s={15} /> <span>Μετά από εργασία σε βαθμολογούν σε Συνεννόηση και Πληρωμή{mr?.communication == null ? ` · ο μέσος όρος φαίνεται από ${RATING_MIN} αξιολογήσεις${mr?.rated ? ` (έχεις ${mr.rated})` : ""}` : ""}.</span></li>
            <li><Icon n="shield" s={15} /> <span>Οι επιχειρήσεις βλέπουν μόνο τον μέσο όρο, όχι ποιος έγραψε τι.</span></li>
            <li><Icon n="mail" s={15} /> <span>Κάτι λάθος; Γράψε μας στο hello@tutumu.gr.</span></li>
          </ul>
        </section>
      )}

      </div></div>
    </div>
  );
}
