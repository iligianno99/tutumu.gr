import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Πίνακας επιχείρησης" };
const STATUS = { pending: "Περιμένει έγκριση", active: "Δημόσια", rejected: "Δεν εγκρίθηκε" } as const;

export default async function Page() {
  const p = await requireRole("business");
  const supabase = await createClient();
  const { data: biz } = await supabase.from("businesses").select("name, slug, types, address, status").eq("owner_id", p.id);
  return (
    <>
      <h1>Πίνακας</h1>
      {(biz ?? []).map((b) => (
        <div className="panel" key={b.slug}>
          <div className="row" style={{ justifyContent: "space-between" }}><h2>{b.name}</h2><span className="tag">{STATUS[b.status as keyof typeof STATUS]}</span></div>
          <p className="meta">{b.types.join(", ")} · {b.address}</p>
          <p className="meta">Διεύθυνση σελίδας: tutumu.gr/epixeiriseis/{b.slug}</p>
          {b.status === "pending" ? <p>Θα σας ειδοποιήσουμε μόλις εγκριθεί η σελίδα σας. Στο μεταξύ, στο επόμενο βήμα θα μπορείτε να συμπληρώσετε στοιχεία, φωτογραφίες, υπηρεσίες και ωράριο.</p> : null}
        </div>
      ))}
      {!biz?.length ? <p className="meta">Δεν βρέθηκε επιχείρηση σε αυτόν τον λογαριασμό.</p> : null}
    </>
  );
}
