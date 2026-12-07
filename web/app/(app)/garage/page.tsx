import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Γκαράζ" };

export default async function Page() {
  const p = await requireRole("owner");
  const supabase = await createClient();
  const { count } = await supabase.from("cars").select("id", { count: "exact", head: true });
  return (
    <>
      <h1>Γεια σου, {p.name.split(" ")[0] || "οδηγέ"}</h1>
      <p className="meta">Ο λογαριασμός σου είναι έτοιμος.</p>
      <div className="panel" style={{ marginTop: 18 }}>
        <h2>Τα αυτοκίνητά σου</h2>
        <p className="meta">{count ? `${count} αυτοκίνητα` : "Δεν έχεις προσθέσει αυτοκίνητο ακόμη."} Η προσθήκη αυτοκινήτου, το βιβλίο service και οι υπενθυμίσεις έρχονται στο επόμενο βήμα.</p>
      </div>
    </>
  );
}
