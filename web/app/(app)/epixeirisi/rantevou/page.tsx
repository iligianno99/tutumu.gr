import type { Metadata } from "next";
import NewEntryPop from "@/components/NewEntryPop";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { allowedKinds, getBusy, getMyBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { STATUS, addDays, bookingWhen, athens, canReady, statusOf, type BookingStatus } from "@/lib/bookings";
import { JOB_ICON, JOB_KINDS, jobLabel, kmFmt, today } from "@/lib/cars";
import Icon, { type IconName } from "@/components/Icon";
import NewEntry from "@/components/NewEntry";
import DriverTrust from "@/components/DriverTrust";
import FinishKind from "@/components/FinishKind";
import BizCalendar, { type CalEvent } from "@/components/BizCalendar";
import { getRatings, getTrust } from "@/lib/customers";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { completeBooking, setBookingStatus } from "../actions";
import { loadBookingPhotos } from "@/lib/bookingPhotos";
import BookingPhotos from "@/components/BookingPhotos";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Ραντεβού επιχείρησης" };
const OK: Record<string, string> = {
  approved: "Το ραντεβού επιβεβαιώθηκε. Ο πελάτης πήρε ειδοποίηση.",
  declined: "Το ραντεβού ακυρώθηκε. Ο πελάτης πήρε ειδοποίηση.",
  noshow: "Σημειώθηκε ότι δεν ήρθε.",
  ready: "Ο πελάτης ειδοποιήθηκε ότι το αυτοκίνητο είναι έτοιμο για παραλαβή.",
  done: "Ολοκληρώθηκε. Η εργασία μπήκε στο βιβλίο service του πελάτη. Αν θες, αξιολόγησε τον πελάτη από το κουμπί του.",
  added: "Το ραντεβού καταχωρήθηκε και επιβεβαιώθηκε. Ο πελάτης πήρε ειδοποίηση.",
};
const TABS: [string, string, IconName][] = [["nea", "Αιτήματα", "bell"], ["epomena", "Επόμενα", "clock"], ["imerologio", "Ημερολόγιο", "cal"], ["istoriko", "Ιστορικό", "book"]];

type Row = {
  id: string; owner_id: string | null; car_id: string | null; activities: { id: string } | { id: string }[] | null; starts_at: string; ends_at: string; slot_label: string; status: BookingStatus; ready_at: string | null; note: string; address: string;
  services: { name: string; kind: string | null; price: number } | null; cars: { brand: string; model: string; plate: string; year: number | null; km: number } | null;
  profiles: { name: string; phone: string } | null;
  invites: { id: string; name: string; phone: string; email: string; brand: string; model: string; plate: string } | null;
};

export default async function Page({ searchParams }: { searchParams: Promise<{ katastasi?: string; ok?: string; error?: string; oloklirosi?: string; nea?: string; vw?: string; n?: string; d?: string; ora?: string }> }) {
  const me = await requireRole("business");
  const [data, sp] = await Promise.all([getMyBusiness(me.id), searchParams]);
  if (!data) redirect("/epixeirisi");
  const supabase = await createClient();
  const { data: rows } = await supabase.from("bookings")
    .select("id, owner_id, car_id, starts_at, ends_at, slot_label, status, ready_at, note, address, activities(id), services(name, kind, price), cars(brand, model, plate, year, km), profiles!bookings_owner_id_fkey(name, phone), invites(id, name, phone, email, brand, model, plate)")
    .eq("business_id", data.biz.id).order("starts_at").limit(300);
  const all = (rows ?? []) as unknown as Row[];
  const now = new Date().toISOString();
  const nea = all.filter((b) => b.status === "requested" && b.ends_at >= now);
  const epomena = all.filter((b) => b.status === "approved");
  const istoriko = all.filter((b) => !nea.includes(b) && !epomena.includes(b)).reverse();
  const tab = TABS.some(([k]) => k === sp.katastasi) ? sp.katastasi! : nea.length ? "nea" : "epomena";
  const list = tab === "nea" ? nea : tab === "epomena" ? epomena : tab === "istoriko" ? istoriko : [];
  const photos = await loadBookingPhotos(supabase, list.slice(0, 100).map((b) => b.id));
  // Calendar: bookings around the chosen date (enough for the month grid), cancelled ones left out.
  const cal = tab === "imerologio";
  const calDay = /^\d{4}-\d\d-\d\d$/.test(sp.d ?? "") ? sp.d! : today();
  const calView = (["day", "n", "week", "month"] as const).find((x) => x === sp.vw) ?? "";
  const calN = Math.min(6, Math.max(2, Number(sp.n) || 3));
  const calFrom = addDays(calDay, -45), calTo = addDays(calDay, 75);
  const calRows = cal ? ((await supabase.from("bookings")
    .select("id, owner_id, car_id, starts_at, ends_at, slot_label, status, ready_at, note, address, activities(id), services(name, kind, price), cars(brand, model, plate, year, km), profiles!bookings_owner_id_fkey(name, phone), invites(id, name, phone, email, brand, model, plate)")
    .eq("business_id", data.biz.id).neq("status", "cancelled").gte("starts_at", `${calFrom}T00:00:00Z`).lte("starts_at", `${calTo}T23:59:59Z`).order("starts_at").limit(1500)).data ?? []) as unknown as Row[] : [];
  const apoQ = `apo=${encodeURIComponent(cal ? `/epixeirisi/rantevou?katastasi=imerologio${calView ? `&vw=${calView}` : ""}${calView === "n" ? `&n=${calN}` : ""}&d=${calDay}` : `/epixeirisi/rantevou?katastasi=${tab}`)}`;
  const calEvents: CalEvent[] = calRows.map((b) => ({
    id: b.id, starts_at: b.starts_at, ends_at: b.ends_at, slot_label: b.slot_label, status: b.status, ready_at: b.ready_at, title: b.services?.name ?? "Ραντεβού",
    cust: b.invites?.name || b.profiles?.name || "Πελάτης", guest: !!b.invites,
    car: b.cars ? `${b.cars.brand} ${b.cars.model} · ${b.cars.plate}` : b.invites ? `${b.invites.brand} ${b.invites.model} · ${b.invites.plate}` : "",
    phone: b.profiles?.phone || b.invites?.phone || "", address: b.address, note: b.note,
    custHref: b.invites ? `/epixeirisi/pelates/i-${b.invites.id}?${apoQ}` : b.owner_id ? `/epixeirisi/pelates/${b.owner_id}?${apoQ}` : null,
  }));
  const nowA = athens(new Date());
  const trust = await getTrust(list.filter((b) => b.status === "requested" || b.status === "approved").map((b) => (b.invites ? null : b.owner_id)));
  // Completed bookings of registered drivers whose job this business has not rated yet.
  const jobOf = (b: Row) => (Array.isArray(b.activities) ? b.activities[0]?.id : b.activities?.id);
  const rated = tab === "istoriko" ? await getRatings(data.biz.id, istoriko.filter((b) => b.status === "completed" && !b.invites && b.owner_id).map(jobOf).filter((x): x is string => !!x)) : {};
  const finish = sp.oloklirosi ? epomena.find((b) => b.id === sp.oloklirosi) : undefined;
  const count: Record<string, number> = { nea: nea.length, epomena: epomena.length, istoriko: istoriko.length };
  const adding = sp.nea === "1" && data.biz.status === "active";
  const [busy, allowed] = adding || finish ? await Promise.all([adding ? getBusy(data.biz.id) : null, allowedKinds(data.biz.types)]) : [null, []];
  const finKinds = JOB_KINDS.filter(([k]) => allowed.includes(k) || k === finish?.services?.kind);
  const finDay = finish ? athens(finish.starts_at).ymd : "";
  // The customer's current due dates (registered drivers only), so the business sees what the job changes.
  const finDues = finish?.car_id && finish.owner_id
    ? ((await supabase.rpc("business_car_dues", { p_owner: finish.owner_id, p_car: finish.car_id })).data ?? []) as { kind: string; due_on: string }[] : null;
  const back = cal ? `/epixeirisi/rantevou?katastasi=imerologio${calView ? `&vw=${calView}` : ""}${calView === "n" ? `&n=${calN}` : ""}&d=${calDay}` : `/epixeirisi/rantevou?katastasi=${tab}`;
  const ora = /^(\d{4}-\d\d-\d\d)T(\d\d:\d\d)$/.exec(sp.ora ?? "");

  const act = (b: Row, status: string, label: React.ReactNode, cls = "btn ghost sm") => (
    <form action={setBookingStatus}><Pending />
      <input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value={status} /><input type="hidden" name="tab" value={tab} />
      <button className={cls}>{label}</button></form>
  );

  return (
    <>
      <div className="head-row"><h1>Ραντεβού</h1>
        {data.biz.status === "active" && <NewEntryPop />}</div>
      {sp.ok && OK[sp.ok] && <p className="toast-msg">{OK[sp.ok]}</p>}
      {!finish && <Notice error={sp.error} />}
      {data.biz.status !== "active" && <p className="biz-status pending"><Icon n="info" s={20} /><span>Οι οδηγοί κλείνουν ραντεβού μόλις εγκριθεί η σελίδα σου.</span></p>}
      <nav className="biz-tabs bk-tabs" aria-label="Ραντεβού">
        {TABS.map(([k, l, ic]) => <Link key={k} href={`/epixeirisi/rantevou?katastasi=${k}`} className={k === tab ? "on" : undefined} aria-current={k === tab ? "page" : undefined}><Icon n={ic} s={18} /><span>{l}</span>{count[k] ? <b className="bk-tabn">{count[k]}</b> : null}</Link>)}
      </nav>

      {cal && <Link className="ical-cta" href="/epixeirisi/rantevou/imerologio"><Icon n="cal" s={18} /><span>Δες τα ραντεβού σου στο ημερολόγιο</span><b>Σύνδεση <Icon n="chevron" s={16} /></b></Link>}
      {cal ? <BizCalendar events={calEvents} hours={data.biz} today={nowA.ymd} nowMin={nowA.min} date={calDay} view={calView} n={calN} from={calFrom} to={calTo} canAdd={data.biz.status === "active" && data.biz.booking_mode !== "none"} /> : list.length ? (
        <ul className="bk-list">{list.map((b) => {
          const past = b.ends_at < now;
          const cust0 = b.invites ? `/epixeirisi/pelates/i-${b.invites.id}` : b.owner_id ? `/epixeirisi/pelates/${b.owner_id}` : null;
          const cust = cust0 && `${cust0}?${apoQ}`;
          const carHref = cust0 && b.car_id && !b.invites ? `${cust0}?oxima=${b.car_id}&${apoQ}` : cust;
          const jobId = jobOf(b);
          return (
            <li key={b.id} className={`bk bkc bk-${statusOf(b).tone}`}>
              <div className="bk-b">
                <div className="bkc-top">
                  <p className="bk-when"><Icon n="clock" s={17} /> {bookingWhen(b, true)}</p>
                  <span className={`bk-st ${statusOf(b).tone}`}>{statusOf(b).label}</span>
                </div>
                <p className="bkc-svc"><Icon n={(b.services?.kind && JOB_ICON[b.services.kind]) || "wrench"} s={18} /> <b>{b.services?.name ?? "Ραντεβού"}</b></p>
                <ul className="bkc-rows">
                  {(() => {
                    const car = b.cars ? `${b.cars.brand} ${b.cars.model}${b.cars.year ? ` (${b.cars.year})` : ""} · ${b.cars.plate}` : b.invites ? `${b.invites.brand} ${b.invites.model} · ${b.invites.plate}` : "";
                    const km = b.cars?.km ? kmFmt(b.cars.km) : "";
                    return car ? <li><Icon n="car" s={16} />{carHref ? <Link href={carHref}>{car}{km && <small> · {km}</small>}</Link> : <span>{car}{km && <small> · {km}</small>}</span>}</li> : null;
                  })()}
                  {b.invites ? (
                    <li><Icon n="user" s={16} /><Link href={`/epixeirisi/pelates/i-${b.invites.id}?${apoQ}`}>{b.invites.name}</Link><span className="tag-inv">χωρίς λογαριασμό</span></li>
                  ) : <li><Icon n="user" s={16} />{cust ? <Link href={cust}>{b.profiles?.name || "Πελάτης"}</Link> : <span>{b.profiles?.name}</span>}</li>}
                  {(b.profiles?.phone || b.invites?.phone) && <li><Icon n="phone" s={16} /><a href={`tel:${b.profiles?.phone || b.invites?.phone}`}>{b.profiles?.phone || b.invites?.phone}</a></li>}
                  {b.address && <li><Icon n="pin" s={16} /><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address)}`} target="_blank" rel="noopener">Στον χώρο του πελάτη: {b.address}</a></li>}
                  {b.note && <li><Icon n="note" s={16} /><span className="j-c">«{b.note}»</span></li>}
                </ul>
                <BookingPhotos photos={photos[b.id]} />
                {b.owner_id && !b.invites && <DriverTrust t={trust[b.owner_id]} compact />}
                {b.status === "requested" && <div className="bkc-main">{act(b, "approved", <><Icon n="check" s={20} /> Αποδοχή</>, "btn ok")}</div>}
                {b.status === "approved" && <div className="bkc-main"><Link className="btn ok" href={`/epixeirisi/rantevou?katastasi=epomena&oloklirosi=${b.id}`} scroll={false}><Icon n="check" s={20} /> Ολοκλήρωση</Link></div>}
                <div className="bkc-more">
                  {b.status === "completed" && jobId && carHref && <Link className="btn ghost sm" href={`${carHref}${carHref.includes("?") ? "&" : "?"}ergasia=${jobId}#job-${jobId}`}><Icon n="book" s={16} /> Εργασία</Link>}
                  {b.status === "completed" && jobId && !b.invites && b.owner_id && !rated[jobId] && <Link className="btn ghost sm" href={`/epixeirisi/pelates/${b.owner_id}?axiologisi=${jobId}`} scroll={false}><Icon n="star" s={16} /> Αξιολόγησε</Link>}
                  {cust && <Link className="btn ghost sm" href={cust}><Icon n="user" s={16} /> Πελάτης</Link>}
                  {(b.profiles?.phone || b.invites?.phone) && b.status !== "completed" && <a className="btn ghost sm" href={`tel:${b.profiles?.phone || b.invites?.phone}`}><Icon n="phone" s={16} /> Κλήση</a>}
                  {b.status === "requested" && act(b, "cancelled", <><Icon n="x" s={16} /> Απόρριψη</>, "btn ghost sm bkc-x")}
                  {canReady(b, now) && act(b, "ready", <><Icon n="key" s={16} /> Για παραλαβή</>, "btn ghost sm bkc-r")}
                  {b.status === "approved" && !b.ready_at && (past ? act(b, "no_show", <><Icon n="alert" s={16} /> Δεν ήρθε</>, "btn ghost sm bkc-w") : act(b, "cancelled", <><Icon n="x" s={16} /> Ακύρωση</>, "btn no sm"))}
                </div>
              </div>
            </li>
          );
        })}</ul>
      ) : (
        <div className="empty-b"><Icon n="cal" s={30} /><p>{tab === "nea" ? <><b>Κανένα νέο αίτημα.</b> Όταν ένας οδηγός κλείσει ραντεβού, θα το δεις εδώ και θα λάβεις ειδοποίηση.</> : tab === "epomena" ? <><b>Δεν υπάρχουν επιβεβαιωμένα ραντεβού.</b></> : <><b>Δεν υπάρχει ιστορικό ακόμα.</b></>}</p></div>
      )}
      <p className="meta">{data.biz.booking_mode === "none" ? <>Έχεις επιλέξει «Χωρίς ραντεβού»: οι οδηγοί δεν κλείνουν online. </> : data.biz.booking_mode === "windows" ? <>Οι οδηγοί κλείνουν σε χρονικά παράθυρα. </> : <>Οι οδηγοί κλείνουν σε ελεύθερη ώρα, μέσα στο ωράριο. </>}<Link href="/epixeirisi/orario">Άλλαξε τρόπο ραντεβού</Link></p>

      {adding && busy && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ne-h">
          <Link href={back} className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="ne-h">Νέα καταχώριση</h2><Link className="ibtn dark" href={back} aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
            <p className="meta">Ραντεβού ή εργασία που έγινε, στο αυτοκίνητο ενός πελάτη.</p>
            <NewEntry hours={data.biz} services={data.services} kinds={JOB_KINDS.filter(([k]) => allowed.includes(k))} busy={busy.busy} now={busy.now} start={ora ? { day: ora[1], time: ora[2] } : undefined} />
          </div>
        </div>
      )}

      {finish && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="fin-h">
          <Link href={cal ? back : "/epixeirisi/rantevou?katastasi=epomena"} className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="fin-h">Ολοκλήρωση εργασίας</h2><Link className="ibtn dark" href={cal ? back : "/epixeirisi/rantevou?katastasi=epomena"} aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
            <p className="meta">{finish.services?.name ?? "Ραντεβού"} · {finish.cars ? `${finish.cars.brand} ${finish.cars.model} · ${finish.cars.plate}` : ""}</p>
            <Notice error={sp.error} />
            <form action={completeBooking} className="job-f"><Pending />
              <input type="hidden" name="id" value={finish.id} />
              {cal ? <><input type="hidden" name="tab" value="imerologio" /><input type="hidden" name="vw" value={calView || "week"} /><input type="hidden" name="d" value={calDay} /><input type="hidden" name="n" value={calN} /></> : null}
              <FinishKind kinds={finKinds} kind={finish.services?.kind ?? finKinds[0]?.[0] ?? "custom"} day={finDay > today() ? today() : finDay} max={today()} dues={finDues} />
              <label htmlFor="title">Περιγραφή εργασίας</label>
              <input id="title" name="title" maxLength={120} defaultValue={finish.services?.name ?? jobLabel(finish.services?.kind ?? finKinds[0]?.[0] ?? "custom")} placeholder="π.χ. Service 60.000 km" required />
              <div className="two">
                <div><label htmlFor="km">Χιλιόμετρα</label><input id="km" name="km" inputMode="numeric" maxLength={9} placeholder={finish.cars?.km ? String(finish.cars.km) : "85000"} /></div>
                <div><label htmlFor="cost">Κόστος (€)</label><input id="cost" name="cost" inputMode="decimal" maxLength={12} placeholder={Number(finish.services?.price) > 0 ? String(finish.services!.price).replace(".", ",") : "0,00"} /></div>
              </div>
              {finish.note && <p className="meta">Σημείωση πελάτη: «{finish.note}»</p>}
              <label htmlFor="comment">Τι έγινε <span className="opt">ανταλλακτικά, υλικά, παρατηρήσεις· το βλέπει ο πελάτης στο βιβλίο service</span></label>
              <textarea id="comment" name="comment" rows={4} maxLength={1000} placeholder="π.χ. Λάδια 5W-30, φίλτρο λαδιού και αέρα. Τα τακάκια μπροστά θέλουν αλλαγή σε ~5.000 km." />
              <label className="check imp-check"><input type="checkbox" name="important" />
                <span><b>Σημαντική εργασία</b><small>π.χ. ιμάντας χρονισμού, συμπλέκτης, φρένα, μηχανή. Τη βλέπουν και άλλα συνεργεία που θα εξυπηρετήσουν το αυτοκίνητο.</small></span></label>
              <button className="btn full lg ok">Ολοκλήρωση και καταγραφή εργασίας</button>
              <p className="meta center">Έγιναν κι άλλες εργασίες; Μετά πρόσθεσέ τες από «Νέα καταχώριση» → Εργασία.</p>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
