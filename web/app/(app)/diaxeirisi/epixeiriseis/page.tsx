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

type Setup = {
  business_id: string; last_seen: string | null; days_30: number; services: number; photos: number; hours_set: boolean; booking_mode: string; ical_used: boolean; promos_live: number;
  bk_driver: number; bk_biz: number; bk_biz_past: number; bk_biz_future: number; bk_done: number; bk_open_late: number;
  jobs: number; jobs_backdated: number; jobs_cost: number; jobs_km: number; jobs_photos: number;
  cust_app: number; cust_inv: number; inv_phone: number; inv_email: number; inv_plate: number; inv_claimed: number; ratings: number;
};
/** Features a business can use; «x/N» on top of the list shows how many use each one. */
const USES: [string, IconName, (u: Setup) => boolean][] = [
  ["Σελίδα με υπηρεσίες", "wrench", (u) => u.services > 0],
  ["Ωράριο", "clock", (u) => u.hours_set],
  ["Ραντεβού από οδηγούς", "cal", (u) => u.bk_driver > 0],
  ["Καταχωρεί νέα ραντεβού", "plus", (u) => u.bk_biz_future > 0],
  ["Περνά παλιά ραντεβού", "book", (u) => u.bk_biz_past > 0],
  ["Περνά εργασίες", "receipt", (u) => u.jobs > 0],
  ["Πελάτες χωρίς λογαριασμό", "userplus", (u) => u.cust_inv > 0],
  ["Προσφορές", "tag", (u) => u.promos_live > 0],
  ["Συγχρονισμός ημερολογίου", "cal", (u) => u.ical_used],
];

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
  const [{ data: setup }, { data }, ...counts] = await Promise.all([
    supabase.rpc("admin_business_setup"),
    supabase.from("businesses").select("id, slug, name, types, address, area, mobile, phone, email, logo_path, status, created_at").eq("status", st).order("created_at", { ascending: false }),
    ...TABS.map(([x]) => supabase.from("businesses").select("id", { count: "exact", head: true }).eq("status", x)),
  ]);
  const use = new Map(((setup ?? []) as Setup[]).map((u) => [u.business_id, u]));
  const isTest = (name: string) => /\(test\)/i.test(name);
  const tests = (data ?? []).filter((b) => isTest(b.name)).length;
  const inTab = (data ?? []).filter((b) => !isTest(b.name)).map((b) => use.get(b.id)).filter(Boolean) as Setup[];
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
      {inTab.length > 0 && (
        <section className="ab-sum">
          <h2><Icon n="chart" s={18} /> Τι χρησιμοποιούν</h2>
          <ul>{USES.map(([l, ic, f]) => { const n = inTab.filter(f).length; return <li key={l} className={n ? "on" : undefined}><Icon n={ic} s={16} /><span>{l}</span><b>{n}/{inTab.length}</b></li>; })}</ul>
          {tests > 0 && <p className="ab-note">Χωρίς {tests === 1 ? "τη δοκιμαστική επιχείρηση" : `${tests} δοκιμαστικές επιχειρήσεις`} (όνομα με «(Test)»).</p>}
        </section>
      )}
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
                {use.get(b.id) && <SetupGrid u={use.get(b.id)!} />}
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

const n = (v: number, one: string, many: string) => `${v} ${v === 1 ? one : many}`;
function SetupGrid({ u }: { u: Setup }) {
  const box = (ic: IconName, t: string, main: string, rows: (string | false)[], warn?: string | false) => (
    <div className={`ab-box${main.startsWith("0") ? " zero" : ""}`}>
      <p className="ab-bt"><Icon n={ic} s={16} /> {t}</p>
      <b>{main}</b>
      {rows.filter(Boolean).map((r) => <span key={r as string}>{r}</span>)}
      {warn && <span className="ab-warn"><Icon n="alert" s={14} /> {warn}</span>}
    </div>
  );
  return (
    <div className="ab-setup">
      <p className="ab-seen"><Icon n="login" s={15} /> {u.last_seen ? <>Τελευταία είσοδος {fmtDate(u.last_seen)} · {n(u.days_30, "μέρα", "μέρες")} τις τελευταίες 30</> : "Δεν έχει μπει ακόμα"}</p>
      <div className="ab-grid">
        {box("store", "Σελίδα", n(u.services, "υπηρεσία", "υπηρεσίες"), [n(u.photos, "φωτογραφία", "φωτογραφίες"), u.hours_set ? "Ωράριο ✓" : "Χωρίς ωράριο", u.booking_mode === "none" ? "Χωρίς online ραντεβού" : u.booking_mode === "windows" ? "Ραντεβού σε ζώνες" : "Ραντεβού σε ώρες", u.promos_live > 0 && n(u.promos_live, "προσφορά", "προσφορές"), u.ical_used && "Ημερολόγιο συνδεδεμένο"])}
        {box("cal", "Ραντεβού", `${u.bk_driver + u.bk_biz}`, [`Από οδηγούς: ${u.bk_driver}`, `Τα πέρασε η ίδια: ${u.bk_biz}`, u.bk_biz > 0 && `παλιά ${u.bk_biz_past} · νέα ${u.bk_biz_future}`, `Ολοκληρώθηκαν: ${u.bk_done}`], u.bk_open_late > 0 && n(u.bk_open_late, "αίτημα αναπάντητο", "αιτήματα αναπάντητα") + " 24ω+")}
        {box("receipt", "Εργασίες", `${u.jobs}`, [u.jobs > 0 && `αναδρομικές: ${u.jobs_backdated}`, u.jobs > 0 && `με κόστος: ${u.jobs_cost} · με km: ${u.jobs_km}`, u.jobs > 0 && `με φωτογραφίες: ${u.jobs_photos}`])}
        {box("users", "Πελάτες", `${u.cust_app + u.cust_inv}`, [`Με λογαριασμό: ${u.cust_app}`, `Χωρίς λογαριασμό: ${u.cust_inv}`, u.cust_inv > 0 && `τηλ. ${u.inv_phone} · email ${u.inv_email} · πινακίδα ${u.inv_plate}`, u.cust_inv > 0 && `γράφτηκαν: ${u.inv_claimed}`, u.ratings > 0 && n(u.ratings, "αξιολόγηση πελάτη", "αξιολογήσεις πελατών")])}
      </div>
    </div>
  );
}
