import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { DAYS, WEEK, hm } from "@/lib/biz";
import BizTabs from "@/components/BizTabs";
import ClosedDates from "@/components/ClosedDates";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { saveHours } from "../actions";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Ωράριο" };
const TIMES = Array.from({ length: 37 }, (_, i) => { const m = 300 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }); // 05:00–23:00

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const me = await requireRole("business");
  const [data, sp] = await Promise.all([getMyBusiness(me.id), searchParams]);
  if (!data) redirect("/epixeirisi");
  const b = data.biz;
  return (
    <>
      <BizTabs slug={b.slug} />
      <h1>Ωράριο</h1>
      {sp.ok && <p className="toast-msg">Το ωράριο αποθηκεύτηκε.</p>}
      <Notice error={sp.error} />
      <form action={saveHours} className="panel biz-f"><Pending />
        <fieldset><legend>Ποιες μέρες είσαι ανοιχτά</legend>
          <div className="day-pick">{WEEK.map((d) => (
            <label key={d}><input type="checkbox" name="days" value={d} defaultChecked={b.open_days.includes(d)} /><span>{DAYS[d].slice(0, 3)}</span></label>
          ))}</div>
        </fieldset>
        <div className="two">
          <div><label htmlFor="open_time">Ανοίγεις</label><select id="open_time" name="open_time" defaultValue={hm(b.open_time)}>{TIMES.map((t) => <option key={t}>{t}</option>)}</select></div>
          <div><label htmlFor="close_time">Κλείνεις</label><select id="close_time" name="close_time" defaultValue={hm(b.close_time)}>{TIMES.map((t) => <option key={t}>{t}</option>)}</select></div>
        </div>
        <label htmlFor="capacity">Πόσα αυτοκίνητα εξυπηρετείς την ίδια ώρα</label>
        <select id="capacity" name="capacity" defaultValue={b.capacity}>{Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}</select>
        <p className="meta">Θα χρησιμεύσει στα ραντεβού: δεν θα κλείνονται περισσότερα από όσα χωράνε.</p>
        <h2 className="f-sec">Μέρες που είσαι κλειστά</h2>
        <ClosedDates initial={b.closed_dates ?? []} />
        <button className="btn full lg" style={{ marginTop: 18 }}>Αποθήκευση</button>
      </form>
    </>
  );
}
