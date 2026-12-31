import type { Metadata } from "next";
import { googleCalendarUrl } from "@/lib/ical";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { bookingWhen, statusOf, type BookingStatus } from "@/lib/bookings";
import { fmtDate } from "@/lib/cars";
import { bizImg } from "@/lib/biz";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { StarInput } from "@/components/Stars";
import { addBookingPhotos, addReview, cancelBooking, removeBookingPhoto } from "./actions";
import { BOOKING_PHOTOS_MAX, loadBookingPhotos } from "@/lib/bookingPhotos";
import BookingPhotos from "@/components/BookingPhotos";
import PhotoPick from "@/components/PhotoPick";
import "../garage.css";
import "./rantevou.css";

export const metadata: Metadata = { title: "Ραντεβού" };
const OK: Record<string, string> = {
  new: "Το αίτημα στάλθηκε. Θα λάβεις ειδοποίηση μόλις το επιβεβαιώσει η επιχείρηση.",
  cancel: "Το ραντεβού ακυρώθηκε.",
  review: "Ευχαριστούμε για την κριτική!",
  photos: "Οι φωτογραφίες ανέβηκαν. Τις βλέπει η επιχείρηση στο ραντεβού.",
  photodel: "Η φωτογραφία αφαιρέθηκε.",
};

type Row = {
  id: string; starts_at: string; ends_at: string; slot_label: string; status: BookingStatus; ready_at: string | null; note: string; address: string; created_at: string; booked_by: string | null; cancelled_by: string | null; cancelled_at: string | null;
  businesses: { name: string; slug: string; address: string; logo_path: string | null; mobile: string; phone: string } | null;
  services: { name: string } | null; cars: { brand: string; model: string; plate: string } | null;
};
type ToReview = { id: string; title: string; done_on: string; businesses: { name: string; slug: string; logo_path: string | null } | null };

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; kritiki?: string; akyrosi?: string }> }) {
  await requireRole("owner");
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: rows }, { data: todo }] = await Promise.all([
    supabase.from("bookings").select("id, starts_at, ends_at, slot_label, status, ready_at, note, address, created_at, booked_by, cancelled_by, cancelled_at, businesses(name, slug, address, logo_path, mobile, phone), services(name), cars(brand, model, plate)")
      .order("starts_at", { ascending: false }).limit(100),
    supabase.from("activities").select("id, title, done_on, businesses(name, slug, logo_path)").not("business_id", "is", null).eq("reviewed", false)
      .order("done_on", { ascending: false }),
  ]);
  const list = (rows ?? []) as unknown as Row[];
  const toReview = (todo ?? []) as unknown as ToReview[];
  const now = new Date().toISOString();
  // A booking marked «Έτοιμο για παραλαβή» stays on top until the business completes it.
  const upcoming = list.filter((b) => (b.status === "requested" || b.status === "approved") && (b.ends_at >= now || !!b.ready_at)).reverse();
  const past = list.filter((b) => !upcoming.includes(b));
  const photos = await loadBookingPhotos(supabase, upcoming.map((b) => b.id));
  const rev = sp.kritiki ? toReview.find((a) => a.id === sp.kritiki) : undefined;
  const cx = sp.akyrosi ? upcoming.find((b) => b.id === sp.akyrosi) : undefined;
  const late = cx ? new Date(cx.starts_at).getTime() - Date.now() < 24 * 3600 * 1000 : false;

  const card = (b: Row, open: boolean) => (
    <li key={b.id} className={`bk bk-${statusOf(b).tone}`}>
      <Logo path={b.businesses?.logo_path} />
      <div className="bk-b">
        <p className="bk-when">{bookingWhen(b)}</p>
        <p><Link href={`/epixeiriseis/${b.businesses?.slug}`}><b>{b.businesses?.name}</b></Link>{b.services ? ` · ${b.services.name}` : ""}</p>
        <p className="meta">{b.cars ? `${b.cars.brand} ${b.cars.model} · ${b.cars.plate}` : ""}{b.address ? ` · Στη διεύθυνσή σου: ${b.address}` : b.businesses?.address ? ` · ${b.businesses.address}` : ""}</p>
        <span className={`bk-st ${statusOf(b).tone}`}>{statusOf(b).label}</span>
        {!open && <p className="bk-trail meta"><Icon n="history" s={14} /> <span>Κλείστηκε {fmtDate(b.created_at.slice(0, 10))} {b.booked_by === "business" ? "από την επιχείρηση" : "από εσένα"}{b.status === "cancelled" ? ` · Ακυρώθηκε${b.cancelled_at ? ` ${fmtDate(b.cancelled_at.slice(0, 10))}` : ""}${b.cancelled_by === "business" ? " από την επιχείρηση" : b.cancelled_by === "driver" ? " από εσένα" : ""}` : ""}</span></p>}
        {open && <BookingPhotos photos={photos[b.id]} bookingId={b.id} remove={removeBookingPhoto} />}
        {open && !b.ready_at && (photos[b.id]?.length ?? 0) < BOOKING_PHOTOS_MAX && (
          <details className="bp-add">
            <summary><Icon n="camera" s={16} /> {photos[b.id]?.length ? "Κι άλλες φωτογραφίες" : "Στείλε φωτογραφίες για εκτίμηση"}</summary>
            <form action={addBookingPhotos}><Pending /><input type="hidden" name="booking" value={b.id} />
              <PhotoPick room={BOOKING_PHOTOS_MAX - (photos[b.id]?.length ?? 0)} label="Διάλεξε φωτογραφίες" />
              <button className="btn sm">Αποστολή</button></form>
          </details>
        )}
        {open && b.ready_at && b.status === "approved" && <p className="bk-pickup"><Icon n="key" s={18} /> Πέρνα να πάρεις το αυτοκίνητο από την {b.businesses?.name}.</p>}
        {open && (
          <div className="dbk-act">
            {(b.businesses?.mobile || b.businesses?.phone) && <a className="dbk-t" href={`tel:${b.businesses.mobile || b.businesses.phone}`}><Icon n="phone" s={20} /><span>Κλήση</span></a>}
            {!b.address && b.businesses?.address && <a className="dbk-t" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.businesses.name}, ${b.businesses.address}`)}`} target="_blank" rel="noopener"><Icon n="pin" s={20} /><span>Οδηγίες</span></a>}
            <details className="dbk-t dbk-cal"><summary><Icon n="cal" s={20} /><span>Ημερολόγιο</span></summary>
              <div className="dbk-menu">
                <a href={googleCalendarUrl({ start: b.starts_at, end: b.ends_at, summary: `${b.services?.name ?? "Ραντεβού"} · ${b.businesses?.name ?? ""}`, description: [b.slot_label && `Ώρα άφιξης: ${b.slot_label}`, b.cars && `${b.cars.brand} ${b.cars.model} · ${b.cars.plate}`, "tutumu.gr/rantevou"].filter(Boolean).join("\n"), location: b.address || b.businesses?.address || undefined })} target="_blank" rel="noopener">Google Calendar</a>
                <a href={`/api/ics/${b.id}.ics`}>iPhone / Outlook</a>
              </div></details>
            <Link className="dbk-c" href={`/rantevou?akyrosi=${b.id}`} scroll={false}><Icon n="x" s={20} /><span>Ακύρωση</span></Link>
          </div>
        )}
      </div>
    </li>
  );

  return (
    <>
      <h1>Ραντεβού</h1>
      {sp.ok && OK[sp.ok] && <p className="toast-msg">{OK[sp.ok]}</p>}
      {!rev && <Notice error={sp.error} />}

      {toReview.length > 0 && (
        <section className="c-sec">
          <h2>Πες μας πώς σου φάνηκε</h2>
          <ul className="rv-todo">{toReview.map((a) => (
            <li key={a.id}>
              <Logo path={a.businesses?.logo_path} />
              <div><b>{a.businesses?.name}</b><span className="meta">{a.title} · {fmtDate(a.done_on)}</span></div>
              <Link className="btn sm" href={`/rantevou?kritiki=${a.id}`} scroll={false}><Icon n="star" s={16} /> Αξιολόγησε</Link>
            </li>
          ))}</ul>
        </section>
      )}

      <section className="c-sec">
        <div className="c-sec-h"><h2>Επόμενα</h2><Link className="btn" href="/epixeiriseis"><Icon n="cal" s={18} /> Κλείσε ραντεβού</Link></div>
        {upcoming.length ? <ul className="bk-list">{upcoming.map((b) => card(b, true))}</ul> : (
          <div className="empty-b"><Icon n="cal" s={30} /><p><b>Δεν έχεις κλείσει ραντεβού.</b> Βρες συνεργείο στον κατάλογο, διάλεξε υπηρεσία και ώρα που σε βολεύει. Η επιχείρηση επιβεβαιώνει και σου θυμίζουμε την προηγούμενη μέρα.</p></div>
        )}
      </section>

      {past.length > 0 && (
        <section className="c-sec">
          <h2>Ιστορικό</h2>
          <ul className="bk-list">{past.map((b) => card(b, false))}</ul>
        </section>
      )}

      {cx && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="cx-h">
          <Link href="/rantevou" className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="cx-h">Ακύρωση ραντεβού στο {cx.businesses?.name ?? "συνεργείο"};</h2><Link className="ibtn dark" href="/rantevou" aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
            <ul className="bkc-rows">
              <li><Icon n="clock" s={18} /><span>{bookingWhen(cx)}</span></li>
              <li><Icon n="store" s={18} /><span>{cx.businesses?.name}{cx.services ? ` · ${cx.services.name}` : ""}</span></li>
              {cx.cars && <li><Icon n="car" s={18} /><span>{cx.cars.brand} {cx.cars.model} · {cx.cars.plate}</span></li>}
            </ul>
            <p className="meta">Η επιχείρηση θα ενημερωθεί και η ώρα θα ελευθερωθεί για άλλους.</p>
            {late && <p className="cx-warn"><Icon n="alert" s={18} /> Το ραντεβού είναι σε λιγότερο από 24 ώρες. Οι ακυρώσεις της τελευταίας στιγμής φαίνονται στις επιχειρήσεις όταν κλείνεις ραντεβού.</p>}
            <div className="cx-btns">
              <Link className="btn ghost" href="/rantevou" scroll={false}>Το κρατάω</Link>
              <form action={cancelBooking}><Pending /><input type="hidden" name="id" value={cx.id} />
                <button className="btn no"><Icon n="x" s={18} /> Ακύρωση ραντεβού</button></form>
            </div>
          </div>
        </div>
      )}
      {rev && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="rv-h">
          <Link href="/rantevou" className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="rv-h">Κριτική για {rev.businesses?.name}</h2><Link className="ibtn dark" href="/rantevou" aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
            <p className="meta">{rev.title} · {fmtDate(rev.done_on)}</p>
            <Notice error={sp.error} />
            <form action={addReview} className="job-f"><Pending />
              <input type="hidden" name="activity" value={rev.id} />
              <StarInput name="quality" label="Ποιότητα εργασίας" />
              <StarInput name="service" label="Εξυπηρέτηση" />
              <StarInput name="value" label="Σχέση ποιότητας/τιμής" />
              <label htmlFor="comment">Σχόλιο <span className="opt">προαιρετικό</span></label>
              <textarea id="comment" name="comment" rows={3} maxLength={1000} placeholder="Τι σου άρεσε, τι θα μπορούσε να γίνει καλύτερα;" />
              <p className="meta">Η κριτική φαίνεται στη σελίδα της επιχείρησης με το μικρό σου όνομα.</p>
              <button className="btn full lg">Δημοσίευση</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function Logo({ path }: { path?: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element -- public storage URL
  return path ? <img className="biz-logo sm" src={bizImg(path)} alt="" /> : <span className="biz-logo sm empty"><Icon n="store" s={18} /></span>;
}
