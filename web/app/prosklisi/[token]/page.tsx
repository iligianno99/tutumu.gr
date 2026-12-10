import type { Metadata } from "next";
import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { acceptInvite } from "./actions";

export const metadata: Metadata = { title: "Πρόσκληση", robots: { index: false } };
type Info = { business: string; slug: string; name: string; email: string; phone: string; car: string; plate: string; summary: string; claimed: boolean };

// A business recorded a booking or a job for someone without an account: this link brings it into their garage.
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const [{ token }, { error }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const [{ data }, me] = await Promise.all([supabase.rpc("invite_info", { p_token: token }), getProfile()]);
  const i = data as Info | null;
  const here = `/prosklisi/${token}`;

  return (
    <main className="auth inv">
      {!i ? (
        <>
          <h1>Η πρόσκληση δεν βρέθηκε</h1>
          <p className="meta">Ο σύνδεσμος μπορεί να είναι λάθος. Ζήτα από την επιχείρηση να σου τον ξαναστείλει.</p>
          <Link className="btn full" href="/">Αρχική</Link>
        </>
      ) : i.claimed ? (
        <>
          <h1>Η πρόσκληση χρησιμοποιήθηκε</h1>
          <p className="meta">Το αυτοκίνητο {i.car} ({i.plate}) έχει ήδη μπει σε γκαράζ στο Tutumu.</p>
          <Link className="btn full" href={me ? "/garage" : "/eisodos?next=/garage"}>Το γκαράζ μου</Link>
        </>
      ) : (
        <>
          <p className="inv-from"><Icon n="store" s={18} /> <Link href={`/epixeiriseis/${i.slug}`}>{i.business}</Link></p>
          <h1>Σου άνοιξε βιβλίο service για το αυτοκίνητό σου</h1>
          <div className="inv-card">
            <p><b>{i.car}</b> <span className="meta">· {i.plate}</span></p>
            {i.summary && <p className="meta">Καταχωρήθηκε: {i.summary}</p>}
          </div>
          <ul className="inv-why">
            <li><Icon n="book" s={18} /> Όλες οι εργασίες του αυτοκινήτου σε ένα ψηφιακό βιβλίο service</li>
            <li><Icon n="bell" s={18} /> Υπενθυμίσεις για ΚΤΕΟ, ασφάλεια, λάδια και ραντεβού</li>
            <li><Icon n="cal" s={18} /> Ραντεβού online και αξιολόγηση της επιχείρησης</li>
          </ul>
          <Notice error={error} />
          {me?.role === "owner" ? (
            <form action={acceptInvite}><Pending />
              <input type="hidden" name="token" value={token} />
              <button className="btn full lg ok">Αποδοχή: βάλε το στο γκαράζ μου</button>
              <p className="meta center">Αν έχεις ήδη αυτό το αυτοκίνητο στο γκαράζ σου, οι εργασίες μπαίνουν σε αυτό.</p>
            </form>
          ) : me ? (
            <p className="err">Είσαι συνδεδεμένος με λογαριασμό επιχείρησης. Για να αποδεχτείς, συνδέσου με λογαριασμό οδηγού.</p>
          ) : (
            <>
              <Link className="btn full lg" href={`/eggrafi?prosklisi=${token}`}>Δωρεάν εγγραφή και αποδοχή</Link>
              <p className="meta center" style={{ marginTop: 12 }}>Έχεις ήδη λογαριασμό; <Link href={`/eisodos?next=${encodeURIComponent(here)}`}>Είσοδος</Link></p>
            </>
          )}
        </>
      )}
    </main>
  );
}
