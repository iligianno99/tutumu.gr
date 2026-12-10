import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { bizImg } from "@/lib/biz";
import { fmtDate } from "@/lib/cars";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { setBusinessStatus } from "../actions";
import "../../epixeirisi/biz.css";

export const metadata: Metadata = { title: "Επιχειρήσεις" };
const TABS = [["pending", "Προς έγκριση"], ["active", "Ενεργές"], ["rejected", "Απορριφθείσες"]] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  await requireRole("admin");
  const { k } = await searchParams;
  const st = TABS.some(([x]) => x === k) ? k! : "pending";
  const supabase = await createClient();
  const { data } = await supabase.from("businesses").select("id, slug, name, types, address, area, mobile, phone, email, logo_path, status, created_at").eq("status", st).order("created_at", { ascending: false });
  return (
    <>
      <h1>Επιχειρήσεις</h1>
      <div className="tabs">{TABS.map(([x, l]) => <Link key={x} href={`/diaxeirisi/epixeiriseis?k=${x}`} className={x === st ? "on" : undefined}>{l}</Link>)}</div>
      {(data ?? []).length ? (
        <ul className="adm-biz">{(data ?? []).map((b) => (
          <li key={b.id} className="panel">
            <div className="row" style={{ alignItems: "flex-start" }}>
              {b.logo_path ? (
                // eslint-disable-next-line @next/next/no-img-element -- public storage URL
                <img className="biz-logo" src={bizImg(b.logo_path)} alt="" />
              ) : <span className="biz-logo empty"><Icon n="store" s={22} /></span>}
              <div style={{ flex: 1 }}>
                <b>{b.name}</b>
                <div className="meta">{b.types.join(", ")} · {b.address}</div>
                <div className="meta">{[b.mobile, b.phone, b.email].filter(Boolean).join(" · ")} · εγγραφή {fmtDate(b.created_at.slice(0, 10))}</div>
              </div>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <Link className="btn ghost sm" href={`/epixeiriseis/${b.slug}`} target="_blank">Δες τη σελίδα</Link>
              {st !== "active" && <form action={setBusinessStatus}><Pending /><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="active" /><button className="btn sm ok">Έγκριση</button></form>}
              {st !== "rejected" && <form action={setBusinessStatus}><Pending /><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="rejected" /><button className="btn sm no">{st === "active" ? "Απόσυρση" : "Απόρριψη"}</button></form>}
            </div>
          </li>
        ))}</ul>
      ) : <p className="meta">Καμία επιχείρηση εδώ.</p>}
    </>
  );
}
