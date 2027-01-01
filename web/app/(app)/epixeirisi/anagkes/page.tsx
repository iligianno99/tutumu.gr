import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { NEEDS_Q } from "@/lib/bizNeeds";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { saveNeeds } from "./actions";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Οι ανάγκες σου", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireRole("business");
  const [sp, { data }] = await Promise.all([searchParams, (await createClient()).rpc("my_biz_needs")]);
  const me = data as { answers: Record<string, string>; answered_at: string | null } | null;
  const a = me?.answers ?? {};
  if (sp.ok) return (
    <div className="nd-page">
      <section className="nd-thanks" role="status">
        <span className="nd-heart"><Icon n="heart" s={34} /></span>
        <h1>Σε ευχαριστούμε από καρδιάς!</h1>
        <p>Αφιέρωσες χρόνο από τη δουλειά σου για να μας πεις τι σε δυσκολεύει, και αυτό σημαίνει πολλά για εμάς.</p>
        <p>Θα διαβάσουμε προσεκτικά κάθε λέξη. Με τις απαντήσεις σου θα φτιάξουμε το Tutumu να δουλεύει καλύτερα για σένα και την επιχείρησή σου.</p>
        <p className="nd-sign">Η ομάδα του Tutumu 💛</p>
        <Link className="btn nd-full" href="/epixeirisi"><Icon n="back" s={18} /> Πίσω στον Πίνακα</Link>
        <Link className="nd-edit" href="/epixeirisi/anagkes">Δες ή άλλαξε τις απαντήσεις σου</Link>
      </section>
    </div>
  );
  return (
    <div className="nd-page">
      <BackLink href="/epixeirisi" label="Πίνακας" />
      <h1>Οι ανάγκες σου</h1>
      <p className="nd-lead">Πες μας τι σε δυσκολεύει, για να σε βοηθήσουμε περισσότερο.</p>
      <ul className="nd-how">
        <li><Icon n="edit" s={16} /> Γράψε με δικά σου λόγια.</li>
        <li><Icon n="check" s={16} /> Άφησε κενή όποια ερώτηση θέλεις.</li>
        <li><Icon n="shield" s={16} /> Τις απαντήσεις τις βλέπει μόνο η ομάδα του Tutumu.</li>
      </ul>
      <Notice error={sp.error} />
      <form action={saveNeeds} className="nd-form"><Pending />
        {NEEDS_Q.map((x, i) => (
          <label key={x.k} className="nd-q">
            <span className="nd-qh"><i><Icon n={x.icon} s={17} /></i><b><small>{i + 1}.</small> {x.q}</b></span>
            {x.hint ? <small className="meta">{x.hint}</small> : null}
            <textarea name={x.k} rows={3} maxLength={1500} defaultValue={a[x.k] ?? ""} />
          </label>
        ))}
        <button className="btn nd-full"><Icon n="check" s={18} /> {me?.answered_at ? "Αποθήκευση αλλαγών" : "Αποστολή"}</button>
      </form>
    </div>
  );
}
