import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { allowedKinds, getBusy, getMyBusiness } from "@/lib/business";
import { CUSTOMER_CRITERIA, STATUS, bookingWhen, type BookingStatus } from "@/lib/bookings";
import { JOB_KINDS, eur, fmtDate, jobLabel, kmFmt } from "@/lib/cars";
import CopyLink from "@/components/CopyLink";
import InviteSheet from "@/components/InviteSheet";
import Icon from "@/components/Icon";
import NewEntry from "@/components/NewEntry";
import DriverTrust from "@/components/DriverTrust";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import Stars, { StarInput } from "@/components/Stars";
import { rateCustomer } from "../../actions";
import { getCustomer, getRatings, getTrust } from "@/lib/customers";
import "../../../garage.css";
import "../../biz.css";

export const metadata: Metadata = { title: "Πελάτης" };
const OK: Record<string, string> = {
  invite: "Καταχωρήθηκε. Στείλε τώρα την πρόσκληση με ένα πάτημα.",
  job: "Η εργασία μπήκε στο βιβλίο service του πελάτη. Πήρε ειδοποίηση.",
  done: "Ολοκληρώθηκε. Η εργασία μπήκε στο βιβλίο service και ο πελάτης πήρε μήνυμα για κριτική.",
  rated: "Η αξιολόγηση αποθηκεύτηκε. Ο πελάτης δεν βλέπει ποια επιχείρηση τον αξιολόγησε.",
};

async function siteUrl() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}

export default async function Page({ params, searchParams }: { params: Promise<{ customer: string }>; searchParams: Promise<{ ok?: string; nea?: string; oxima?: string; ergasia?: string; axiologisi?: string; error?: string; apo?: string }> }) {
  const me = await requireRole("business");
  const [data, { customer: key }, sp] = await Promise.all([getMyBusiness(me.id), params, searchParams]);
  if (!data) redirect("/epixeirisi");
  const c = await getCustomer(data.biz.id, key);
  if (!c) notFound();
  const here = `/epixeirisi/pelates/${key}`;
  // Back to where the customer was opened from (a booking on the dashboard or in Ραντεβού), else the customers list.
  const apo = sp.apo && /^\/epixeirisi(\/rantevou)?(\?[\w=&-]*)?$/.test(sp.apo) ? sp.apo : null;
  const backTo = apo ?? "/epixeirisi/pelates", backLabel = !apo ? "Πελάτες" : apo.startsWith("/epixeirisi/rantevou") ? "Ραντεβού" : "Πίνακας";
  const trust = c.kind === "driver" ? (await getTrust([key]))[key] : undefined;
  const name = c.profile?.name || c.invite?.name || "Οδηγός";
  const phone = c.profile?.phone || c.invite?.phone || "";
  const email = c.invite?.email || ""; // a registered driver's email is never shown to businesses
  const adding = sp.nea === "1" && c.kind === "driver" && data.biz.status === "active";
  const [busy, allowed] = adding ? await Promise.all([getBusy(data.biz.id), allowedKinds(data.biz.types)]) : [null, []];
  const only = c.kind === "driver" ? c.cars.find((x) => x.id === sp.oxima) : undefined; // filter to one car
  const bookings = only ? c.bookings.filter((b) => b.car_id === only.id) : c.bookings;
  const jobs = only ? c.jobs.filter((j) => j.car_id === only.id) : c.jobs;
  // Ratings of this business's jobs for a registered driver (invited people have no account to rate yet).
  const ratable = c.kind === "driver" ? c.jobs.filter((j) => j.business_id === data.biz.id) : [];
  const ratings = await getRatings(data.biz.id, ratable.map((j) => j.id));
  const rating = ratable.find((j) => j.id === sp.axiologisi);
  const carName = (id: string | null) => { const x = c.cars.find((y) => y.id === id); return x ? `${x.brand} ${x.model}` : c.invite ? `${c.invite.brand} ${c.invite.model}` : ""; };

  let share: { link: string; text: string } | null = null;
  if (c.invite && !c.invite.claimed_at) {
    const link = `${await siteUrl()}/prosklisi/${c.invite.token}`;
    // A booking made for them comes first: «σου έκλεισε ραντεβού …»; otherwise the recorded job.
    const next = c.bookings.filter((b) => b.status === "requested" || b.status === "approved").sort((a, b) => a.starts_at.localeCompare(b.starts_at)).find((b) => b.starts_at > new Date().toISOString());
    const car = `${c.invite.brand} ${c.invite.model} (${c.invite.plate})`;
    const what = next ? `σου έκλεισε ραντεβού ${bookingWhen(next)} για το ${car}. Δες το ραντεβού` : `κατέγραψε ${c.invite.summary || "μια εργασία"} για το ${car}. Δες το`;
    share = { link, text: `👋 Γεια ${c.invite.name.split(" ")[0]}! Η ${data.biz.name} ${what} και κράτα το βιβλίο service του αυτοκινήτου σου στο Tutumu, δωρεάν: ${link}` };
  }

  return (
    <>
      <BackLink href={backTo} label={backLabel} />
      {sp.ok && OK[sp.ok] && <p className="toast-msg">{OK[sp.ok]}</p>}
      {!rating && <Notice error={sp.error} />}
      <div className="cust-head">
        <span className="dr-av"><Icon n="user" s={22} /></span>
        <div><h1>{name}</h1>{c.invite && <span className="tag-inv">{c.invite.claimed_at ? "αποδέχτηκε την πρόσκληση" : "χωρίς λογαριασμό"}</span>}</div>
      </div>
      <DriverTrust t={trust} full />
      <div className="row cust-act">
        {phone && <a className="btn ghost sm" href={`tel:${phone}`}><Icon n="phone" s={16} /> {phone}</a>}
        {email && <a className="btn ghost sm" href={`mailto:${email}`}><Icon n="mail" s={16} /> Email</a>}
        {c.kind === "driver" && data.biz.status === "active" && <Link className="btn sm" href={`${here}?nea=1`} scroll={false}><Icon n="plus" s={16} /> Νέα καταχώριση</Link>}
      </div>

      {share && (
        <section className="inv-box">
          <h2>Πρόσκληση στο Tutumu</h2>
          <p className="meta">{c.invite!.email
            ? c.invite!.email_sent_at ? `Στάλθηκε email στο ${c.invite!.email} στις ${fmtDate(c.invite!.email_sent_at.slice(0, 10))}.` : `Θα σταλεί email στο ${c.invite!.email}.`
            : "Δεν υπάρχει email: στείλ' την εσύ με ένα πάτημα."} Μόλις την αποδεχτεί, το αυτοκίνητο και οι εργασίες μπαίνουν στο γκαράζ του.</p>
          <InviteSheet first={c.invite!.name.split(" ")[0]} text={share.text} link={share.link} phone={phone} email={email} auto={sp.ok === "invite"} />
          <CopyLink url={share.link} />
        </section>
      )}

      <h2>Αυτοκίνητα</h2>
      <ul className="cust-cars">
        {c.kind === "driver" ? c.cars.map((x) => (
          <li key={x.id} className={only?.id === x.id ? "on" : undefined}><Link href={c.cars.length < 2 ? "#istoriko" : only?.id === x.id ? `${here}#istoriko` : `${here}?oxima=${x.id}#istoriko`} scroll={c.cars.length < 2}>
            <b>{x.brand} {x.model}</b> <span className="meta">{x.plate}{x.year ? ` · ${x.year}` : ""}{x.km ? ` · ${kmFmt(x.km)}` : ""}</span>
            <span className="cc-go">{c.cars.length > 1 && only?.id === x.id ? "Όλα τα αυτοκίνητα ✕" : "Ιστορικό ›"}</span></Link></li>))
          : <li><b>{c.invite!.brand} {c.invite!.model}</b> <span className="meta">· {c.invite!.plate}{c.invite!.year ? ` · ${c.invite!.year}` : ""}</span></li>}
      </ul>

      {only && <p className="cust-only"><Icon n="car" s={16} /> Βλέπεις μόνο το {only.brand} {only.model} · {only.plate}. <Link href={here} scroll={false}>Όλα τα αυτοκίνητα</Link></p>}
      {bookings.length > 0 && (
        <>
          <h2>Ραντεβού</h2>
          <ul className="bk-list">{bookings.map((b) => (
            <li key={b.id} className={`bk bk-${STATUS[b.status as BookingStatus].tone}`}><div className="bk-b">
              <p className="bk-when">{bookingWhen(b)}</p>
              <p><b>{b.services?.name ?? "Ραντεβού"}</b> <span className="meta">· {carName(b.car_id)}</span></p>
              <span className={`bk-st ${STATUS[b.status as BookingStatus].tone}`}>{STATUS[b.status as BookingStatus].label}</span>
            </div></li>
          ))}</ul>
        </>
      )}

      <h2 id="istoriko" className="anchor-t">Ιστορικό εργασιών{only && c.cars.length > 1 ? ` · ${only.brand} ${only.model}` : ""}</h2>
      {jobs.length ? (
        <ol className="jobs">{jobs.map((j) => {
          const other = j.business_id !== data.biz.id;
          return (
            <li key={j.id} id={`job-${j.id}`} className={[j.important && "imp", sp.ergasia === j.id && "hl"].filter(Boolean).join(" ") || undefined}><span className="j-dot" /><div className="j-b">
              {j.important && <p className="j-imp"><Icon n="star" s={14} /> Σημαντική εργασία</p>}
              <div className="j-h"><b>{j.title || jobLabel(j.kind)}</b>{!other && Number(j.cost) > 0 && <em>{eur(Number(j.cost))}</em>}</div>
              <p className="meta"><Icon n="cal" s={14} /> {fmtDate(j.done_on)}{j.km ? ` · ${kmFmt(j.km)}` : ""} · {carName(j.car_id)}</p>
              {other ? <p className="j-biz"><Icon n="store" s={14} /> {j.businesses?.name ?? "Καταχώριση του οδηγού"}</p> : j.business_comment && <p className="j-c">{j.business_comment}</p>}
              {ratable.includes(j) && (ratings[j.id] ? (
                <div className="cr-done">
                  {CUSTOMER_CRITERIA.map(([k, l]) => <span key={k}>{l} <Stars value={ratings[j.id][k]} s={13} /></span>)}
                  {ratings[j.id].note && <p className="meta">Σημείωση: {ratings[j.id].note}</p>}
                  <Link href={`${here}?axiologisi=${j.id}`} scroll={false} className="meta">Αλλαγή αξιολόγησης</Link>
                </div>
              ) : <Link className="btn ghost sm cr-btn" href={`${here}?axiologisi=${j.id}`} scroll={false}><Icon n="star" s={16} /> Αξιολόγησε τον πελάτη</Link>)}
            </div></li>
          );
        })}</ol>
      ) : <p className="meta">Δεν υπάρχουν εργασίες ακόμα.</p>}
      <p className="meta">Βλέπεις τις εργασίες που έκανες εσύ και τις σημαντικές εργασίες άλλων επιχειρήσεων (π.χ. ιμάντας, φρένα).</p>

      {rating && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="cr-h">
          <Link href={here} className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="cr-h">{sp.ok === "done" ? "Πώς ήταν ο πελάτης;" : "Αξιολόγηση πελάτη"}</h2><Link className="ibtn dark" href={here} aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
            <p className="meta">{rating.title || jobLabel(rating.kind)} · {fmtDate(rating.done_on)} · {carName(rating.car_id)}</p>
            <Notice error={sp.error} />
            <form action={rateCustomer} className="cr-form"><Pending />
              <input type="hidden" name="job" value={rating.id} /><input type="hidden" name="cust" value={key} />
              {CUSTOMER_CRITERIA.map(([k, l]) => <StarInput key={k} name={k} label={l} value={ratings[rating.id]?.[k]} />)}
              <label>Σημείωση για σένα (προαιρετικά)
                <textarea name="note" maxLength={500} rows={2} defaultValue={ratings[rating.id]?.note ?? ""} placeholder="π.χ. προτιμά μήνυμα στο Viber" /></label>
              <p className="meta">Μένει ιδιωτικό. Οι άλλες επιχειρήσεις και ο πελάτης βλέπουν μόνο τον μέσο όρο όλων των επιχειρήσεων, από 3 αξιολογήσεις και πάνω, ποτέ ποιος έγραψε τι. Τη σημείωση τη βλέπεις μόνο εσύ. Η Συνέπεια μετράει μόνη της από τα ραντεβού.</p>
              <button className="btn full">Αποθήκευση</button>
              {sp.ok === "done" && <Link className="btn ghost full" href={here} scroll={false}>Παράλειψη</Link>}
            </form>
          </div>
        </div>
      )}

      {adding && busy && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ne-h">
          <Link href={here} className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="ne-h">Νέα καταχώριση</h2><Link className="ibtn dark" href={here} aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
            <NewEntry hours={data.biz} services={data.services} kinds={JOB_KINDS.filter(([k]) => allowed.includes(k))} busy={busy.busy} now={busy.now}
              preset={{ id: c.profile!.id, name: c.profile!.name.split(" ")[0], cars: c.cars.map(({ id, brand, model, plate, year, km }) => ({ id, brand, model, plate, year, km })) }} />
          </div>
        </div>
      )}
    </>
  );
}
