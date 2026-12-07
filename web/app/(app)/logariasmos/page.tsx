import Link from "next/link";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { signOut } from "@/app/auth/actions";
import Pending from "@/components/Pending";

export const metadata: Metadata = { title: "Λογαριασμός" };
const ROLE = { owner: "Οδηγός", business: "Επιχείρηση", admin: "Διαχείριση" };

export default async function Page() {
  const p = (await getProfile())!;
  return (
    <>
      <h1>Λογαριασμός</h1>
      <div className="panel" style={{ maxWidth: 560 }}>
        {[["Όνομα", p.name], ["Email", p.email], ["Κινητό", p.phone], ["Ρόλος", ROLE[p.role]]].map(([k, v]) => (
          <p key={k} style={{ margin: "6px 0" }}><span className="meta">{k}: </span>{v || "—"}</p>
        ))}
        <div className="row" style={{ marginTop: 12 }}>
          <Link className="btn ghost sm" href="/neos-kodikos">Αλλαγή κωδικού</Link>
          <form action={signOut}><Pending /><button className="btn sm">Έξοδος</button></form>
        </div>
      </div>
    </>
  );
}
