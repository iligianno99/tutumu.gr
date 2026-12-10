import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { setBusinessStatus } from "./actions";
import Pending from "@/components/Pending";

export const metadata: Metadata = { title: "Διαχείριση" };

export default async function Page() {
  await requireRole("admin");
  const supabase = await createClient();
  const [owners, biz, cars, pending] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "owner"),
    supabase.from("businesses").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("cars").select("id", { count: "exact", head: true }),
    supabase.from("businesses").select("id, name, types, address, mobile, email").eq("status", "pending").order("created_at"),
  ]);
  return (
    <>
      <h1>Διαχείριση</h1>
      <div className="cards">
        {[[owners.count, "οδηγοί"], [biz.count, "ενεργές επιχειρήσεις"], [cars.count, "αυτοκίνητα"], [pending.data?.length, "προς έγκριση"]].map(([n, l]) => (
          <div className="panel" key={String(l)}><b style={{ fontSize: 28 }}>{n ?? 0}</b><div className="meta">{l}</div></div>
        ))}
      </div>
      <div className="row" style={{ gap: 8, margin: "0 0 14px", flexWrap: "wrap" }}>
        <Link className="btn sm" href="/diaxeirisi/statistika">Στατιστικά & στόχοι</Link>
        <Link className="btn ghost sm" href="/diaxeirisi/xristes">Όλοι οι χρήστες</Link>
      </div>
      <div className="panel">
        <h2>Προς έγκριση</h2>
        {(pending.data ?? []).map((b) => (
          <div key={b.id} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--line)", padding: "10px 0" }}>
            <div><b>{b.name}</b><div className="meta">{b.types.join(", ")} · {b.address} · {b.mobile} · {b.email}</div></div>
            <div className="row">
              <form action={setBusinessStatus}><Pending /><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="active" /><button className="btn sm ok">Έγκριση</button></form>
              <form action={setBusinessStatus}><Pending /><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="rejected" /><button className="btn sm no">Απόρριψη</button></form>
            </div>
          </div>
        ))}
        {!pending.data?.length ? <p className="meta">Καμία εκκρεμότητα.</p> : null}
      </div>
    </>
  );
}
