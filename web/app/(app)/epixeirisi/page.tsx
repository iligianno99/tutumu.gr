import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { bizChecklist, bizImg } from "@/lib/biz";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import ScoreRing from "@/components/ScoreRing";
import DriverTrust from "@/components/DriverTrust";
import { getTrust } from "@/lib/customers";
import BizStats from "@/components/BizStats";
import { createClient } from "@/lib/supabase/server";
import { addDays, athens, bookingWhen, canReady, dayLong, minText, type BookingStatus } from "@/lib/bookings";
import { JOB_ICON, today } from "@/lib/cars";
import { setBookingStatus } from "./actions";
import type { Referrals } from "@/lib/referrals";
import NewsCard from "@/components/NewsCard";
import { latestNews, newsFor } from "@/lib/whatsnew";
import { loadBookingPhotos } from "@/lib/bookingPhotos";
import BookingPhotos from "@/components/BookingPhotos";
import "../garage.css";
import "./biz.css";

export const metadata: Metadata = { title: "Πίνακας επιχείρησης" };

const OK: Record<string, string> = {
  approved: "Το ραντεβού επιβεβαιώθηκε. Ο πελάτης πήρε ειδοποίηση.",
  declined: "Το αίτημα απορρίφθηκε. Ο πελάτης πήρε ειδοποίηση.",
  noshow: "Σημειώθηκε ότι δεν ήρθε.",
  ready: "Ο πελάτης ειδοποιήθηκε ότι το αυτοκίνητο είναι έτοιμο για παραλαβή.",
};
const DAYS = 7;

type Row = {
  id: string; owner_id: string | null; starts_at: string; ends_at: string; slot_label: string; status: BookingStatus; ready_at: string | null; note: string; address: string;
  services: { name: string; kind: string } | null; cars: { brand: string; model: string; plate: string } | null;
  profiles: { name: string; phone: string } | null;
  invites: { id: string; name: string; phone: string; brand: string; model: string; plate: string } | null;
};

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; per?: string; apo?: string; eos?: string }> }) {
  const me = await requireRole("business");
  const [data, sp] = await Promise.all([getMyBusiness(me.id), searchParams]);
  if (!data) return <><h1>Πίνακας</h1><p className="meta">Δεν βρέθηκε επιχείρηση σε αυτόν τον λογαριασμό. Γράψε μας για να τη συνδέσουμε.</p></>;
  const { biz, photos, services } = data;
  const list = bizChecklist(biz, photos.length, services.length);
  const done = list.filter((x) => x.done).length, pct = Math.round((done / list.length) * 100);
  const todo = list.filter((x) => !x.done);

  const supabase = await createClient();
  const now = new Date().toISOString(), t = today(), last = addDays(t, DAYS);
  const { data: rows } = await supabase.from("bookings")
    .select("id, owner_id, starts_at, ends_at, slot_label, status, ready_at, note, address, services(name, kind), cars(brand, model, plate), profiles!bookings_owner_id_fkey(name, phone), invites(id, name, phone, brand, model, plate)")
    .eq("business_id", biz.id).in("status", ["requested", "approved"]).gte("ends_at", new Date(Date.now() - 864e5).toISOString())
    .order("starts_at").limit(200);
  const all = (rows ?? []) as unknown as Row[];
  const refs = (await supabase.rpc("my_referrals")).data as Referrals | null;
  const requests = all.filter((b) => b.status === "requested" && b.ends_at >= now);
  const approved = all.filter((b) => b.status === "approved");
  const todays = approved.filter((b) => athens(b.starts_at).ymd === t);
  const next = approved.filter((b) => { const d = athens(b.starts_at).ymd; return d > t && d <= last; });
  const later = approved.filter((b) => athens(b.starts_at).ymd > last).length;
  const byDay = next.reduce<Record<string, Row[]>>((m, b) => { (m[athens(b.starts_at).ymd] ??= []).push(b); return m; }, {});
  const live = biz.status === "active";
  const bkPhotos = await loadBookingPhotos(supabase, all.map((b) => b.id));
  const trust = await getTrust(requests.slice(0, 3).map((b) => (b.invites ? null : b.owner_id)));

  const act = (b: Row, status: string, label: React.ReactNode, cls = "btn ghost sm") => (
    <form action={setBookingStatus}><Pending />
      <input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value={status} /><input type="hidden" name="from" value="pinakas" />
      <button className={cls}>{label}</button></form>
  );
  const who = (b: Row) => b.invites?.name || b.profiles?.name || "Πελάτης";
  const phone = (b: Row) => b.profiles?.phone || b.invites?.phone || "";
  const car = (b: Row) => b.cars ? `${b.cars.brand} ${b.cars.model} · ${b.cars.plate}` : b.invites ? `${b.invites.brand} ${b.invites.model} · ${b.invites.plate}` : "";
  const cust = (b: Row) => b.invites ? `/epixeirisi/pelates/i-${b.invites.id}` : b.owner_id ? `/epixeirisi/pelates/${b.owner_id}` : null;
  const time = (b: Row) => b.slot_label ? <><b>{b.slot_label}</b><small>{minText(athens(b.starts_at).min)}–{minText(athens(b.ends_at).min)}</small></> : <><b>{minText(athens(b.starts_at).min)}</b><small>έως {minText(athens(b.ends_at).min)}</small></>;
  const body = (b: Row) => {
    const c = cust(b);
    return (
      <div className="ag-b">
        <p className="ag-svc"><Icon n={JOB_ICON[b.services?.kind ?? ""] ?? "wrench"} s={17} /><b>{b.services?.name ?? "Ραντεβού"}</b></p>
        <div className="ag-rows">
          {car(b) && <p><Icon n="car" s={16} /><span>{car(b)}</span></p>}
          <p><Icon n="user" s={16} />{c ? <Link href={c}>{who(b)}</Link> : <span>{who(b)}</span>}</p>
          {phone(b) && <p><Icon n="phone" s={16} /><a href={`tel:${phone(b)}`}>{phone(b)}</a></p>}
        </div>
        {b.address && <p className="meta"><a className="bk-link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address)}`} target="_blank" rel="noopener"><Icon n="pin" s={15} /> Στον χώρο του πελάτη: {b.address}</a></p>}
        {b.note && <p className="j-c">«{b.note}»</p>}
        <BookingPhotos photos={bkPhotos[b.id]} />
        {b.status === "requested" && b.owner_id && <DriverTrust t={trust[b.owner_id]} />}
      </div>
    );
  };
  const tel = (b: Row) => phone(b) ? <a className="btn ghost sm" href={`tel:${phone(b)}`} aria-label={`Κλήση ${who(b)}`}><Icon n="phone" s={16} /> Κλήση</a> : null;

  return (
    <>
      <div className="biz-head">
        {biz.logo_path ? (
          // eslint-disable-next-line @next/next/no-img-element -- public storage URL
          <img className="biz-logo" src={bizImg(biz.logo_path)} alt="" />
        ) : <span className="biz-logo empty"><Icon n="store" s={26} /></span>}
        <div><h1>{biz.name}</h1><p className="meta">{biz.types.join(", ")}{biz.area ? ` · ${biz.area}` : ""}</p></div>
        {live && <Link className="btn sm biz-new" href="/epixeirisi/rantevou?nea=1" scroll={false}><Icon n="plus" s={18} /> <span>Νέα καταχώριση</span></Link>}
      </div>
      <NewsCard latest={latestNews("business")} text={newsFor("business").filter((n) => n.d === latestNews("business")).map((n) => n.t).join(", ")} />

      {pct < 100 && (
        <section className="biz-done">
          <ScoreRing value={pct} size={72} />
          <div>
            <h2>Η σελίδα σου είναι {pct}% έτοιμη</h2>
            <p className="meta">Οι σελίδες με φωτογραφίες, υπηρεσίες και τιμές παίρνουν πολύ περισσότερες κλήσεις.</p>
          </div>
          <ul className="missions">{todo.map((x) => (
            <li key={x.key}><Link href={x.href}><Icon n="spark" s={16} /><span className="m-t">{x.label}</span><Icon n="chevron" s={16} /></Link></li>
          ))}</ul>
        </section>
      )}

      {biz.status === "pending" && (
        <div className="biz-status pending"><Icon n="info" s={20} />
          <p><b>Η σελίδα σου περιμένει έγκριση.</b> Συνήθως εγκρίνεται μέσα σε μία εργάσιμη. Στο μεταξύ συμπλήρωσέ την, για να είναι έτοιμη όταν τη δουν οι οδηγοί.</p></div>
      )}
      {biz.status === "rejected" && (
        <div className="biz-status rejected"><Icon n="info" s={20} />
          <p><b>Η σελίδα δεν εγκρίθηκε.</b> Έλεγξε ότι τα στοιχεία είναι σωστά και γράψε μας για να την ξαναδούμε.</p></div>
      )}
      {sp.ok && OK[sp.ok] && <p className="toast-msg">{OK[sp.ok]}</p>}
      <Notice error={sp.error} />

      <section className="ag">
        <div className="ag-h"><h2>Αιτήματα ραντεβού{requests.length ? <span className="ag-n hot">{requests.length}</span> : null}</h2>
          {requests.length > 3 && <Link href="/epixeirisi/rantevou?katastasi=nea">Όλα</Link>}</div>
        {requests.length ? (
          <ul className="ag-list">{requests.slice(0, 3).map((b) => (
            <li key={b.id} className="ag-req">
              <div className="ag-when">{bookingWhen(b)}</div>
              {body(b)}
              <div className="ag-act">{act(b, "approved", <><Icon n="check" s={16} /> Αποδοχή</>, "btn sm ok")}{act(b, "cancelled", <><Icon n="x" s={16} /> Απόρριψη</>, "btn sm no")}{tel(b)}</div>
            </li>
          ))}</ul>
        ) : <p className="ag-empty"><Icon n="check" s={18} /> Κανένα αίτημα σε αναμονή.</p>}
      </section>

      <section className="ag">
        <div className="ag-h"><h2>Σήμερα <small className="meta">{dayLong(t)}</small></h2></div>
        {todays.length ? (
          <ul className="ag-list">{todays.map((b) => (
            <li key={b.id} className={b.ends_at < now ? "past" : undefined}>
              <div className="ag-t">{time(b)}</div>
              {body(b)}
              <div className="ag-act">
                <Link className="btn sm ok" href={`/epixeirisi/rantevou?katastasi=epomena&oloklirosi=${b.id}`} scroll={false}><Icon n="check" s={16} /> Ολοκλήρωση</Link>
                {canReady(b, now) && act(b, "ready", <><Icon n="key" s={16} /> Έτοιμο</>, "btn sm ghost bkc-r")}
                {b.ready_at ? <span className="bk-st ready">Έτοιμο για παραλαβή</span> : b.ends_at < now ? act(b, "no_show", "Δεν ήρθε", "btn sm warn") : tel(b)}
              </div>
            </li>
          ))}</ul>
        ) : <p className="ag-empty"><Icon n="cal" s={18} /> Κανένα ραντεβού σήμερα.</p>}
      </section>

      <section className="ag">
        <div className="ag-h"><h2>Επόμενες {DAYS} μέρες{next.length ? <span className="ag-n">{next.length}</span> : null}</h2>
          {(next.length > 0 || later > 0) && <Link href="/epixeirisi/rantevou?katastasi=epomena">Όλα τα επόμενα</Link>}</div>
        {next.length ? Object.entries(byDay).map(([d, bs]) => (
          <div key={d} className="ag-day">
            <h3>{d === addDays(t, 1) ? `Αύριο, ${dayLong(d)}` : dayLong(d)}</h3>
            <ul className="ag-list">{bs.map((b) => (
              <li key={b.id}><div className="ag-t">{time(b)}</div>{body(b)}<div className="ag-act">{tel(b)}</div></li>
            ))}</ul>
          </div>
        )) : <p className="ag-empty"><Icon n="cal" s={18} /> Κανένα ραντεβού τις επόμενες {DAYS} μέρες{later ? `. Έχεις ${later} αργότερα.` : "."}</p>}
        {!live && <p className="meta">Οι οδηγοί κλείνουν ραντεβού μόλις εγκριθεί η σελίδα σου.</p>}
      </section>

      <div className="biz-quick">
        <Link className="btn ghost" href={`/epixeiriseis/${biz.slug}`}><Icon n="store" s={22} /> {live ? "Δες τη σελίδα σου" : "Προεπισκόπηση"}</Link>
        <Link className="btn ghost" href="/epixeirisi/stoixeia"><Icon n="edit" s={22} /> Επεξεργασία</Link>
      </div>

      <Link className="ref-card" href="/epixeirisi/systaseis"><Icon n="userplus" s={26} />
        <div><b>Συστάσεις</b><span className="meta">{refs ? `Έφερες ${refs.drivers12} ${refs.drivers12 === 1 ? "οδηγό" : "οδηγούς"} και ${refs.biz12} ${refs.biz12 === 1 ? "επιχείρηση" : "επιχειρήσεις"} · ` : ""}Μοιράσου το link σου με πελάτες και επιχειρήσεις</span></div>
        <Icon n="chevron" s={20} /></Link>

      <BizStats sp={sp} rating={Number(biz.rating)} reviewCount={biz.review_count} />
      {!live && <p className="meta">Οι προβολές και οι επαφές αρχίζουν να μετράνε μόλις εγκριθεί η σελίδα.</p>}
    </>
  );
}
