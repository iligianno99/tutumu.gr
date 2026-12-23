import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { bizImg } from "@/lib/biz";
import { fmtDate } from "@/lib/cars";
import Icon, { type IconName } from "@/components/Icon";
import Pending from "@/components/Pending";
import { setBusinessStatus } from "../actions";
import "../../garage.css";
import "../../epixeirisi/biz.css";

export const metadata: Metadata = { title: "Επιχειρήσεις" };
const TABS: [string, string, IconName][] = [["pending", "Προς έγκριση", "clock"], ["active", "Ενεργές", "check"], ["rejected", "Απορριφθείσες", "x"]];
const EMPTY: Record<string, [string, string]> = {
  pending: ["Καμία επιχείρηση δεν περιμένει έγκριση.", "Όταν γραφτεί μια νέα, θα τη δεις εδώ και θα λάβεις ειδοποίηση."],
  active: ["Καμία ενεργή επιχείρηση ακόμα.", ""],
  rejected: ["Καμία απορριφθείσα επιχείρηση.", ""],
};

export default async function Page({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  await requireRole("admin");
  const { k } = await searchParams;
  const st = TABS.some(([x]) => x === k) ? k! : "pending";
  const supabase = await createClient();
  const [{ data }, ...counts] = await Promise.all([
    supabase.from("businesses").select("id, slug, name, types, address, area, mobile, phone, email, logo_path, status, created_at").eq("status", st).order("created_at", { ascending: false }),
    ...TABS.map(([x]) => supabase.from("businesses").select("id", { count: "exact", head: true }).eq("status", x)),
  ]);
  const count = Object.fromEntries(TABS.map(([x], i) => [x, counts[i].count ?? 0]));
  const act = (id: string, status: string, label: React.ReactNode, cls: string) => (
    <form action={setBusinessStatus}><Pending /><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={status} /><button className={cls}>{label}</button></form>
  );
  return (
    <>
      <h1>Επιχειρήσεις</h1>
      <nav className="biz-tabs bk-tabs bt-3" aria-label="Επιχειρήσεις">
        {TABS.map(([x, l, ic]) => <Link key={x} href={`/diaxeirisi/epixeiriseis?k=${x}`} className={x === st ? "on" : undefined} aria-current={x === st ? "page" : undefined}><Icon n={ic} s={18} /><span>{l}</span>{count[x] ? <b className="bk-tabn">{count[x]}</b> : null}</Link>)}
      </nav>
      {(data ?? []).length ? (
        <ul className="bk-list adm-biz">{(data ?? []).map((b) => {
          const tel = b.mobile || b.phone;
          return (
            <li key={b.id} className="bk bkc">
              <div className="bk-b">
                <div className="ab-top">
                  {b.logo_path ? (
                    // eslint-disable-next-line @next/next/no-img-element -- public storage URL
                    <img className="biz-logo sm" src={bizImg(b.logo_path)} alt="" />
                  ) : <span className="biz-logo sm"><Icon n="store" s={20} /></span>}
                  <div className="ab-name"><b>{b.name}</b><span>{b.types.join(" · ")}</span></div>
                </div>
                <ul className="bkc-rows">
                  {(b.address || b.area) && <li><Icon n="pin" s={16} /><span>{b.address || b.area}</span></li>}
                  {b.mobile && <li><Icon n="phone" s={16} /><a href={`tel:${b.mobile}`}>{b.mobile}</a></li>}
                  {b.phone && b.phone !== b.mobile && <li><Icon n="phone" s={16} /><a href={`tel:${b.phone}`}>{b.phone}</a></li>}
                  {b.email && <li><Icon n="mail" s={16} /><a href={`mailto:${b.email}`}>{b.email}</a></li>}
                  <li><Icon n="clock" s={16} /><span>Εγγραφή {fmtDate(b.created_at.slice(0, 10))}</span></li>
                </ul>
                {st !== "active" && <div className="bkc-main">{act(b.id, "active", <><Icon n="check" s={20} /> Έγκριση</>, "btn ok")}</div>}
                <div className="bkc-more">
                  <Link className="btn ghost sm" href={`/epixeiriseis/${b.slug}`} target="_blank"><Icon n="eye" s={16} /> Σελίδα</Link>
                  {tel && <a className="btn ghost sm" href={`tel:${tel}`}><Icon n="phone" s={16} /> Κλήση</a>}
                  {st !== "rejected" && act(b.id, "rejected", <><Icon n="x" s={16} /> {st === "active" ? "Απόσυρση" : "Απόρριψη"}</>, "btn ghost sm bkc-x")}
                </div>
              </div>
            </li>
          );
        })}</ul>
      ) : <div className="empty-b"><Icon n="store" s={30} /><p><b>{EMPTY[st][0]}</b>{EMPTY[st][1] && <> {EMPTY[st][1]}</>}</p></div>}
    </>
  );
}
