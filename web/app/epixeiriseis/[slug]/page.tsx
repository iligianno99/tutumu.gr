import type { Metadata } from "next";
import Gallery from "@/components/Gallery";
import Link from "next/link";
import { notFound } from "next/navigation";
import Directory from "@/components/Directory";
import Icon, { type IconName } from "@/components/Icon";
import { TrackLink, TrackView } from "@/components/BizTrack";
import { getBookingData, getBusinessBySlug, getReviews } from "@/lib/business";
import { getProfile } from "@/lib/auth";
import BookingForm from "@/components/BookingForm";
import StickyBook from "@/components/StickyBook";
import Notice from "@/components/Notice";
import Stars from "@/components/Stars";
import { CRITERIA, avg, stars1 } from "@/lib/bookings";
import { listAreas, listBusinesses } from "@/lib/directory";
import { BIZ_TYPES, DAYS, WEEK, bizImg, dayRanges, durText, hoursText, intl, mapsUrl, openNow, typeBySlug, withHttp } from "@/lib/biz";
import { JOB_ICON, eur, fmtDate, today } from "@/lib/cars";
import { SITE, crumbs, itemList, ldJson } from "@/lib/site";
import "../../(app)/garage.css";
import "../dir.css";

type P = { params: Promise<{ slug: string }> };
type SP = { searchParams: Promise<{ rantevou?: string; y?: string; error?: string }> };


export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const t = typeBySlug(slug);
  if (t) return { title: `${t.plural}: τιμές, ωράριο, περιοχές`, description: `${t.plural} με τιμές, ωράριο και φωτογραφίες. Διάλεξε περιοχή και βρες το κοντινότερο.`, alternates: { canonical: `/epixeiriseis/${slug}` } };
  const d = await getBusinessBySlug(slug);
  if (!d) return { title: "Δεν βρέθηκε" };
  const b = d.biz;
  const desc = (b.description || `${b.types.join(", ")} στην περιοχή ${b.area}. Ωράριο ${hoursText(b)}.`).slice(0, 160);
  return {
    title: `${b.name}: ${b.types[0] ?? "Επιχείρηση"}${b.area ? ` στο ${b.area}` : ""}`,
    description: desc,
    alternates: { canonical: `/epixeiriseis/${b.slug}` },
    robots: b.status === "active" ? undefined : { index: false, follow: false },
    openGraph: { title: b.name, description: desc, images: [b.cover_path ? bizImg(b.cover_path) : { url: "/opengraph-image.png", width: 1200, height: 630 }] },
  };
}

export default async function Page({ params, searchParams }: P & SP) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const t = typeBySlug(slug);
  if (t) {
    const [list, areas] = await Promise.all([listBusinesses({ type: slug }), listAreas(slug)]);
    return (
      <main className="wrap">
        <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(crumbs([["Αρχική", "/"], ["Επιχειρήσεις", "/epixeiriseis"], [t.plural, `/epixeiriseis/${slug}`]]))} />
        <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(itemList(t.plural, list))} />
        <Directory list={list} areas={areas} f={{ type: slug }} title={t.plural} intro={`${t.plural} με τιμές, ωράριο και φωτογραφίες.`} />
        {areas.length > 0 && (
          <section className="dir-areas"><h2>{t.plural} ανά περιοχή</h2>
            <ul>{areas.map((a) => <li key={a.slug}><Link href={`/epixeiriseis/${slug}/${a.slug}`}>{t.plural} {a.name} <small>{a.n}</small></Link></li>)}</ul>
          </section>
        )}
      </main>
    );
  }

  const d = await getBusinessBySlug(slug);
  if (!d) notFound();
  const { biz: b, photos, services, promos } = d;
  const [reviews, me] = await Promise.all([getReviews(b.id), getProfile()]);
  const canBook = b.status === "active" && b.booking_mode !== "none";
  const wins = b.booking_mode === "windows" ? b.booking_windows ?? [] : [];
  const booking = canBook && !!sp.rantevou && me?.role === "owner" ? await getBookingData(b.id, me.id) : null;
  const here = `/epixeiriseis/${b.slug}`;
  const mine = !!me && me.id === b.owner_id; // the business looking at its own page (owner 01/01/2027)
  const crit = CRITERIA.map(([k, l]) => [l, reviews.length ? reviews.reduce((x, r) => x + r[k], 0) / reviews.length : 0] as const);
  const open = openNow(b);
  const mob = b.mobile || b.phone;
  const closedSoon = (b.closed_dates ?? []).filter((x) => x >= today()).slice(0, 6);
  const actions: { what: string; href: string; icon: IconName; label: string; ext?: boolean }[] = [
    ...(mob ? [{ what: "call", href: `tel:+${intl(mob)}`, icon: "phone" as IconName, label: "Κλήση" }] : []),
    ...(b.mobile && b.viber ? [{ what: "viber", href: `viber://chat?number=%2B${intl(b.mobile)}`, icon: "chat" as IconName, label: "Viber" }] : []),
    ...(b.mobile && b.whatsapp ? [{ what: "whatsapp", href: `https://wa.me/${intl(b.mobile)}`, icon: "chat" as IconName, label: "WhatsApp", ext: true }] : []),
    ...(b.address ? [{ what: "map", href: mapsUrl(b), icon: "pin" as IconName, label: "Οδηγίες", ext: true }] : []),
    ...(b.email ? [{ what: "email", href: `mailto:${b.email}`, icon: "mail" as IconName, label: "Email" }] : []),
    ...(b.website ? [{ what: "web", href: withHttp(b.website), icon: "globe" as IconName, label: "Ιστοσελίδα", ext: true }] : []),
  ];
  const tt = b.tiktok ? (b.tiktok.startsWith("@") ? `https://www.tiktok.com/${b.tiktok}` : withHttp(b.tiktok)) : "";
  const ig = b.instagram ? (b.instagram.startsWith("@") ? `https://instagram.com/${b.instagram.slice(1)}` : withHttp(b.instagram)) : "";
  const typeOf = BIZ_TYPES.find((x) => b.types.includes(x.name));
  const ld = {
    "@context": "https://schema.org", "@type": b.types.includes("Γενικό συνεργείο") || b.types.includes("Ηλεκτρολογείο") ? "AutoRepair" : b.types.includes("Πλυντήριο") || b.types.includes("Car detailing") ? "AutoWash" : b.types.includes("Ενοικίαση αυτοκινήτων") ? "AutoRental" : "AutomotiveBusiness",
    name: b.name, url: `${SITE}/epixeiriseis/${b.slug}`, description: b.description || undefined,
    telephone: mob ? `+${intl(mob)}` : undefined, email: b.email || undefined, image: b.cover_path ? bizImg(b.cover_path) : undefined,
    logo: b.logo_path ? bizImg(b.logo_path) : undefined,
    address: { "@type": "PostalAddress", streetAddress: b.address, addressLocality: b.area, addressCountry: "GR" },
    ...(b.lat != null && b.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: b.lat, longitude: b.lng }, hasMap: `https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}` } : {}),
    openingHoursSpecification: WEEK.flatMap((x) => dayRanges(b, x).map(([o, c]) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][x], opens: o, closes: c }))),
    sameAs: [b.facebook && withHttp(b.facebook), ig, tt].filter(Boolean),
    aggregateRating: b.review_count ? { "@type": "AggregateRating", ratingValue: Number(b.rating), reviewCount: b.review_count, bestRating: 5, worstRating: 1 } : undefined,
    review: reviews.slice(0, 5).map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.author_name || "Πελάτης" }, datePublished: r.created_at.slice(0, 10), reviewBody: r.comment || undefined, reviewRating: { "@type": "Rating", ratingValue: avg(r), bestRating: 5, worstRating: 1 } })),
    makesOffer: services.filter((s) => Number(s.price) > 0).map((s) => ({ "@type": "Offer", name: s.name, price: Number(s.price), priceCurrency: "EUR" })),
  };

  return (
    <main className="wrap bp">
      {b.status === "active" ? <TrackView id={b.id} /> : (
        <p className="biz-preview"><Icon n="info" s={18} /> Προεπισκόπηση: η σελίδα {b.status === "pending" ? "περιμένει έγκριση και" : ""} δεν φαίνεται ακόμα στους οδηγούς.</p>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(ld)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(crumbs([["Αρχική", "/"], ["Επιχειρήσεις", "/epixeiriseis"], ...(typeOf ? [[typeOf.plural, `/epixeiriseis/${typeOf.slug}`] as [string, string]] : []), [b.name, `/epixeiriseis/${b.slug}`]]))} />
      {mine ? (
        <div className="bp-mine">
          <Link href="/epixeirisi" className="back"><Icon n="back" s={18} /> Πίνακας</Link>
          <p><Icon n="eye" s={16} /> Έτσι βλέπουν οι οδηγοί τη σελίδα σου. <Link href="/epixeirisi/stoixeia">Επεξεργασία</Link></p>
        </div>
      ) : <Link href="/epixeiriseis" className="back"><Icon n="back" s={18} /> Κατάλογος</Link>}

      <section className="bp-hero">
        <div className="bp-cover" style={{ background: b.color }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
          {b.cover_path ? <img src={bizImg(b.cover_path)} alt={b.name} /> : <Icon n="store" s={56} />}
        </div>
        <div className="bp-id">
          {b.logo_path ? (
            // eslint-disable-next-line @next/next/no-img-element -- public storage URL
            <img className="biz-logo lg" src={bizImg(b.logo_path)} alt="" />
          ) : <span className="biz-logo lg empty"><Icon n="store" s={30} /></span>}
          <div>
            <h1>{b.name}</h1>
            <p className="meta">{b.types.join(" · ")}</p>
            {b.review_count > 0 ? <a href="#kritikes" className="bp-rate"><Stars value={Number(b.rating)} count={b.review_count} /></a> : <p className="bcard-m meta">Χωρίς κριτικές ακόμα</p>}
            <p className="bcard-m"><Icon n="pin" s={14} /><span>{b.address}</span></p>
            <p className="bcard-m"><span className={open ? "dot-open" : "dot-closed"} /><span><b>{open ? "Ανοιχτά τώρα" : "Κλειστά τώρα"}</b> · {hoursText(b)}</span></p>
          </div>
        </div>
        {b.status === "active" && b.booking_mode === "none" && <p className="meta">Δεν κλείνει ραντεβού online. Κάλεσε ή στείλε μήνυμα για να κανονίσεις.</p>}
        {canBook && wins.length > 0 && <p className="meta bp-wins">Ραντεβού σε χρονικό παράθυρο: {wins.map((w) => `${w.label} ${w.start}–${w.end}`).join(" · ")}</p>}
        {(actions.length > 0 || canBook) && (
          <div className="bp-act">
  {canBook && <Link className="btn yel bp-book" href={`${here}?rantevou=1#rantevou`} scroll={false}><Icon n="cal" s={20} /> Κλείσε ραντεβού</Link>}
            {actions.map((a) => (
            <TrackLink key={a.what} id={b.id} what={a.what} href={a.href} className={a.what === "call" && !canBook ? "btn" : "btn ghost"} {...(a.ext ? { target: "_blank", rel: "noopener" } : {})}>
              <Icon n={a.icon} s={18} /> {a.label}
            </TrackLink>
          ))}</div>
        )}
      </section>

      <div className="bp-grid">
        <div>
          {promos.length > 0 && (
            <section className="c-sec" id="prosfores">
              <h2>Προσφορές</h2>
              <ul className="of-list pub">{promos.map((o) => (
                <li key={o.id}>
                  <span className="of-ic" aria-hidden><Icon n="percent" s={18} /></span>
                  <div className="of-t"><b>{o.title}</b>{o.description && <span>{o.description}</span>}
                    <small><Icon n="car" s={14} /> {o.brands.length ? o.brands.join(", ") : "Όλες οι μάρκες"} · έως {fmtDate(o.valid_until)}</small></div>
                  {canBook && <Link className="btn sm" href={`${here}?rantevou=1#rantevou`} scroll={false}><Icon n="cal" s={16} /> Ραντεβού</Link>}
                </li>
              ))}</ul>
            </section>
          )}
          {b.description && <section className="c-sec"><h2>Σχετικά</h2><p className="bp-desc">{b.description}</p></section>}

          <section className="c-sec">
            <h2>Υπηρεσίες και τιμές</h2>
            {services.length ? (
              <ul className="svc-list pub">{services.map((s) => (
                <li key={s.id} className="psv">
                  <span className="psv-i"><Icon n={JOB_ICON[s.kind] ?? "wrench"} s={20} /></span>
                  <div className="psv-t"><b>{s.name}</b>
                    <span className="psv-tags">
                      <span className={Number(s.price) > 0 ? "psv-p" : "psv-p est"}><Icon n="tag" s={13} />{Number(s.price) > 0 ? `από ${eur(Number(s.price))}` : "Κατόπιν εκτίμησης"}</span>
                      <span><Icon n="clock" s={13} />{durText(s.duration_min)}</span>
                      {s.at_customer && <span><Icon n="pin" s={13} />στον χώρο σου</span>}
                    </span></div>
                  {canBook && <Link className="btn ghost sm psv-b" href={`${here}?rantevou=1&y=${s.id}#rantevou`} scroll={false} aria-label={`Ραντεβού για ${s.name}`}><Icon n="cal" s={16} /> Ραντεβού</Link>}</li>
              ))}</ul>
            ) : <p className="meta">Η επιχείρηση δεν έχει βάλει ακόμα υπηρεσίες. Πάρε τηλέφωνο για τιμή.</p>}
          </section>

          <section className="c-sec" id="kritikes">
            <h2>Κριτικές</h2>
            {reviews.length ? (
              <>
                <div className="rv-sum">
                  <div className="rv-big"><b>{stars1(Number(b.rating))}</b><Stars value={Number(b.rating)} s={18} /><span className="meta">{b.review_count} {b.review_count === 1 ? "κριτική" : "κριτικές"}</span></div>
                  <ul className="rv-crit">{crit.map(([l, v]) => <li key={l}><span>{l}</span><span className="bar"><i style={{ width: `${(v / 5) * 100}%` }} /></span><b>{stars1(v)}</b></li>)}</ul>
                </div>
                <ul className="rv-list">{reviews.map((r) => (
                  <li key={r.id}>
                    <div className="rv-h"><b>{r.author_name || "Πελάτης"}</b><Stars value={avg(r)} s={14} /><span className="meta">{fmtDate(r.created_at.slice(0, 10))}</span></div>
                    {r.job && <p className="rv-job"><Icon n={JOB_ICON[r.job.kind] ?? "wrench"} s={14} /> {r.job.title}</p>}
                    {r.comment && <p>{r.comment}</p>}
                    {r.reply && <p className="rv-reply"><b>Απάντηση της επιχείρησης</b>{r.reply}</p>}
                  </li>
                ))}</ul>
              </>
            ) : <p className="meta">Δεν υπάρχουν κριτικές ακόμα.</p>}
            <p className="rv-note"><Icon n="check" s={16} /> Κριτική γράφουν μόνο οδηγοί που έκαναν εργασία εδώ μέσω του Tutumu.</p>
          </section>

          {photos.length > 0 && (
            <section className="c-sec"><h2>Φωτογραφίες</h2>
              <Gallery photos={photos} alt={b.name} />
            </section>
          )}
        </div>

        <aside>
          <section className="panel">
            <h2>Ωράριο</h2>
            <table className="hours"><tbody>{WEEK.map((x) => (
              <tr key={x} className={new Date().getDay() === x ? "today" : undefined}><th>{DAYS[x]}</th><td>{dayRanges(b, x).length ? dayRanges(b, x).map(([o, c]) => <span key={o} className="hr-r">{o}–{c}</span>) : "Κλειστά"}</td></tr>
            ))}</tbody></table>
            {closedSoon.length > 0 && <p className="meta">Κλειστά επίσης: {closedSoon.map(fmtDate).join(", ")}</p>}
            {wins.length > 0 && (
              <>
                <h3 className="hours-h">Ραντεβού σε χρονικά παράθυρα</h3>
                <table className="hours"><tbody>{wins.map((w) => (
                  <tr key={w.start}><th>{w.label}</th><td>{w.start}–{w.end}</td></tr>
                ))}</tbody></table>
                <p className="meta">Φέρνεις το αυτοκίνητο μέσα στο παράθυρο που κλείνεις, τις μέρες που είναι ανοιχτά.</p>
              </>
            )}
          </section>
          <section className="panel">
            <h2>Μάρκες</h2>
            <p>{b.brands.length ? b.brands.join(", ") : "Όλες οι μάρκες"}</p>
          </section>
          {(b.facebook || ig || tt) && (
            <section className="panel"><h2>Social</h2>
              <div className="row">
                {b.facebook && <a className="btn ghost sm" href={withHttp(b.facebook)} target="_blank" rel="noopener">Facebook</a>}
                {ig && <a className="btn ghost sm" href={ig} target="_blank" rel="noopener">Instagram</a>}
                {tt && <a className="btn ghost sm" href={tt} target="_blank" rel="noopener">TikTok</a>}
              </div>
            </section>
          )}
        </aside>
      </div>

      {canBook && !sp.rantevou && <StickyBook href={`${here}?rantevou=1#rantevou`} name={b.name} note={b.review_count > 0 ? `★ ${String(Number(b.rating).toFixed(1)).replace(".", ",")} · ${b.review_count} κριτικές` : undefined} />}

      {canBook && sp.rantevou && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="bk-h" id="rantevou">
          <Link href={here} className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="bk-h">Ραντεβού: {b.name}</h2><Link className="ibtn dark" href={here} aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
            <Notice error={sp.error} />
            {!me ? (
              <div className="bk-login">
                <p>Για να κλείσεις ραντεβού χρειάζεσαι λογαριασμό. Είναι δωρεάν και παίρνει ένα λεπτό.</p>
                <Link className="btn full lg" href={`/eggrafi?next=${encodeURIComponent(`${here}?rantevou=1`)}`}>Δημιούργησε λογαριασμό</Link>
                <Link className="btn ghost full" href={`/eisodos?next=${encodeURIComponent(`${here}?rantevou=1`)}`}>Έχω ήδη λογαριασμό</Link>
              </div>
            ) : me.role !== "owner" ? (
              <p className="meta">Ραντεβού κλείνουν οι λογαριασμοί οδηγών.</p>
            ) : !booking?.cars.length ? (
              <div className="bk-login">
                <p>Πρόσθεσε πρώτα το αυτοκίνητό σου, για να ξέρει η επιχείρηση τι θα δει.</p>
                <Link className="btn full lg" href="/garage/new"><Icon n="plus" s={18} /> Πρόσθεσε αυτοκίνητο</Link>
              </div>
            ) : (
              <BookingForm biz={b} services={services} cars={booking.cars} busy={booking.busy} now={booking.now} pre={sp.y} lastAddress={booking.lastAddress} />
            )}
          </div>
        </div>
      )}
    </main>
  );
}
