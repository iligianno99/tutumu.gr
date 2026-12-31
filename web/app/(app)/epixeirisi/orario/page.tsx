import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { WEEK, hm } from "@/lib/biz";
import WeekHoursEditor from "@/components/WeekHoursEditor";
import BizTabs from "@/components/BizTabs";
import BookingModeFields from "@/components/BookingModeFields";
import ClosedDates from "@/components/ClosedDates";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { saveHours } from "../actions";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Ωράριο και ραντεβού" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const me = await requireRole("business");
  const [data, sp] = await Promise.all([getMyBusiness(me.id), searchParams]);
  if (!data) redirect("/epixeirisi");
  const b = data.biz;
  return (
    <>
      <BizTabs slug={b.slug} />
      <h1>Ωράριο και ραντεβού</h1>
      {sp.ok && <p className="toast-msg">Το ωράριο και τα ραντεβού αποθηκεύτηκαν.</p>}
      <Notice error={sp.error} />
      <form action={saveHours} className="panel biz-f"><Pending />
        <h2 className="f-sec" style={{ marginTop: 0 }}>Ωράριο ανά ημέρα</h2>
        <p className="meta">Κάθε μέρα το δικό της ωράριο. Αν κλείνεις το μεσημέρι, πρόσθεσε «Δεύτερο ωράριο» (π.χ. 09:00–14:00 και 17:00–21:00): τα ραντεβού κλείνονται μόνο μέσα σε αυτά.</p>
        <WeekHoursEditor initial={b.week_hours ?? Object.fromEntries(WEEK.map((d) => [String(d), b.open_days.includes(d) ? [[hm(b.open_time), hm(b.close_time)]] : []]))} />
        <h2 className="f-sec">Ραντεβού</h2>
        <BookingModeFields mode={b.booking_mode} windows={b.booking_windows ?? []} capacity={b.capacity} />
        <h2 className="f-sec">Μέρες που είσαι κλειστά</h2>
        <ClosedDates initial={b.closed_dates ?? []} />
        <button className="btn full lg" style={{ marginTop: 18 }}>Αποθήκευση</button>
      </form>
    </>
  );
}
