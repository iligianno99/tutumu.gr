import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { bizChecklist, bizImg } from "@/lib/biz";
import Icon, { type IconName } from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import DriverTrust from "@/components/DriverTrust";
import { getTrust } from "@/lib/customers";
import BizStats from "@/components/BizStats";
import { createClient } from "@/lib/supabase/server";
import { addDays, athens, bookingWhen, canReady, dayLong, minText, type BookingStatus } from "@/lib/bookings";
import { JOB_ICON, today } from "@/lib/cars";
import { setBookingStatus } from "./actions";
import type { Referrals } from "@/lib/referrals";
import NewEntryPop from "@/components/NewEntryPop";
import ScoreRing from "@/components/ScoreRing";
import ShareButtons from "@/components/ShareButtons";
import CopyLink from "@/components/CopyLink";
import QrFull from "@/components/QrFull";
import { qrSvg } from "@/lib/qr";
import { SITE } from "@/lib/site";
import { signupLink } from "@/lib/referrals";
import { listCustomers } from "@/lib/customers";
import { bizOpp } from "@/lib/bizOpps";
import BizMsgPop from "@/components/BizMsgPop";
import { fmtDate } from "@/lib/cars";
import NewsCard from "@/components/NewsCard";
import { latestNews, newsFor } from "@/lib/whatsnew";
import { loadBookingPhotos } from "@/lib/bookingPhotos";
import BookingPhotos from "@/components/BookingPhotos";
import "../garage.css";
import "./biz.css";
import { dismissNeeds } from "./anagkes/actions";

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
  const needs = (await supabase.rpc("my_biz_needs")).data as { show: boolean; can_skip?: boolean } | null;
  const requests = all.filter((b) => b.status === "requested" && b.ends_at >= now);
  const approved = all.filter((b) => b.status === "approved");
  const todays = approved.filter((b) => athens(b.starts_at).ymd === t);
  const next = approved.filter((b) => { const d = athens(b.starts_at).ymd; return d > t && d <= last; });
  // The next 3 days under «Σήμερα», unless today is already busy (owner 31/12/2026).
  const soonDays = [1, 2, 3].map((n) => addDays(t, n));
  const soon = todays.length >= 4 ? [] : soonDays.map((d) => [d, next.filter((b) => athens(b.starts_at).ymd === d)] as [string, Row[]]);
  const live = biz.status === "active";
  const bkPhotos = await loadBookingPhotos(supabase, all.map((b) => b.id));
  const [trust, customers, { data: promoRows }] = await Promise.all([getTrust(requests.slice(0, 3).map((b) => (b.invites ? null : b.owner_id))), listCustomers(biz.id),
    supabase.from("promotions").select("id, title, valid_until").eq("business_id", biz.id).gte("valid_until", t).order("valid_until")]);
  const promos = (promoRows ?? []) as { id: string; title: string; valid_until: string }[];
  const daysTo = (d: string) => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${t}T00:00:00Z`)) / 864e5);
  const newCust = customers.filter((c) => c.first && c.first >= addDays(t, -30)).length;
  const opp0 = live ? bizOpp(biz.types, customers, t) : null;
  const opp = opp0?.icon === "percent" ? null : opp0;
  const oppOwners = (opp?.who ?? []).filter((c) => !c.invite).map((c) => c.key);
  const oppInv = (opp?.who ?? []).filter((c) => c.invite).length;
  const oppReady = oppOwners.length ? (((await supabase.rpc("biz_message_check", { p_owners: oppOwners })).data as { ok: string[] } | null)?.ok.length ?? 0) : 0;
  const dl = refs ? signupLink(SITE, refs.code) : "";
  const qr = dl ? await qrSvg(dl) : "";
  const stOf = (b: Row): [string, IconName, string] => b.ready_at ? ["Έτοιμο για παραλαβή", "key", "rd"] : b.ends_at < now ? ["Πέρασε η ώρα", "clock", "late"] : b.starts_at <= now ? ["Τώρα", "wrench", "now"] : ["Επιβεβαιωμένο", "check", "ok"];

  const act = (b: Row, status: string, label: React.ReactNode, cls = "btn ghost sm") => (
    <form action={setBookingStatus}><Pending />
      <input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value={status} /><input type="hidden" name="from" value="pinakas" />
      <button className={cls}>{label}</button></form>
  );
  const who = (b: Row) => b.invites?.name || b.profiles?.name || "Πελάτης";
  const phone = (b: Row) => b.profiles?.phone || b.invites?.phone || "";
  const car = (b: Row) => b.cars ? `${b.cars.brand} ${b.cars.model} · ${b.cars.plate}` : b.invites ? `${b.invites.brand} ${b.invites.model} · ${b.invites.plate}` : "";
  const cust = (b: Row) => b.invites ? `/epixeirisi/pelates/i-${b.invites.id}?apo=%2Fepixeirisi` : b.owner_id ? `/epixeirisi/pelates/${b.owner_id}?apo=%2Fepixeirisi` : null;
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

  const kpi = (n: React.ReactNode, l: string, href: string, ic: IconName, hot = false) => (
    <Link href={href} className={`dk${hot ? " hot" : ""}`}><Icon n={ic} s={18} /><b>{n}</b><span>{l}</span></Link>
  );

  return (
    <>
      <div className="biz-head">
        {biz.logo_path ? (
          // eslint-disable-next-line @next/next/no-img-element -- public storage URL
          <img className="biz-logo" src={bizImg(biz.logo_path)} alt="" />
        ) : <span className="biz-logo empty"><Icon n="store" s={26} /></span>}
        <div><h1>{biz.name}</h1><p className="meta">{biz.types.join(", ")}{biz.area ? ` · ${biz.area}` : ""}</p>
          <p className="biz-links"><Link href="/epixeirisi/stoixeia"><Icon n="edit" s={14} /> Επεξεργασία σελίδας</Link>{live && <Link href={`/epixeiriseis/${biz.slug}`}><Icon n="eye" s={14} /> Προβολή</Link>}</p></div>
      </div>
      {live && <NewEntryPop className="btn biz-new-full" />}
      <NewsCard latest={latestNews("business")} text={newsFor("business").filter((n) => n.d === latestNews("business")).map((n) => n.t).join(", ")} />
      {needs?.show && (
        <section className="nd-card">
          <i><Icon n="chat" s={20} /></i>
          <div><b>Πες μας τι σε δυσκολεύει, για να σε βοηθήσουμε</b><small>Αν ξέρουμε τι σε δυσκολεύει, μπορούμε να σε βοηθήσουμε περισσότερο. 7 σύντομες ερωτήσεις, απαντάς με δικά σου λόγια.</small>
            <div className="nd-card-a"><Link className="btn sm" href="/epixeirisi/anagkes"><Icon n="edit" s={15} /> Απάντησε</Link><form action={dismissNeeds}><Pending /><button className="btn ghost sm">Όχι τώρα</button></form>{needs.can_skip && <form action={dismissNeeds}><Pending /><input type="hidden" name="skip" value="1" /><button className="btn ghost sm nd-skip">Παράλειψη</button></form>}</div>
          </div>
        </section>
      )}

      {pct < 100 && (
        <section className="dprog">
          <ScoreRing value={pct} size={64} />
          <div className="dprog-m">
            <p className="dprog-t"><b>Φτάσε τη σελίδα σου στο 100%</b> <span className="dprog-left"><Icon n="flag" s={13} /> {todo.length === 1 ? "Λείπει 1 βήμα" : `Λείπουν ${todo.length} βήματα`}</span></p>
            <p className="meta">Μια πλήρης σελίδα, με φωτογραφίες, υπηρεσίες και ωράριο, πείθει περισσότερους οδηγούς να κλείσουν ραντεβού.</p>
            <div className="dprog-todo">{todo.map((x, i) => (
              <Link key={x.href + x.label} href={x.href} className={i === 0 ? "btn sm" : "chip"}>{i === 0 ? <Icon n="spark" s={15} /> : <Icon n="plus" s={13} />} {x.label}</Link>
            ))}</div>
          </div>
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

      <div className="dkpis">
        {kpi(requests.length, "Αιτήματα για απάντηση", "/epixeirisi/rantevou?katastasi=nea", "bell", requests.length > 0)}
        {kpi(todays.length, "Ραντεβού σήμερα", "/epixeirisi/rantevou?katastasi=imerologio", "cal")}
        {kpi(next.length, `Επόμενες ${DAYS} μέρες`, "/epixeirisi/rantevou?katastasi=epomena", "clock")}
        {kpi(newCust ? `+${newCust}` : 0, "Νέοι πελάτες (30 μέρες)", "/epixeirisi/pelates?f=neoi", "userplus")}
      </div>

      <div className="dcols">
        <div>
          <section className="ag">
            <div className="ag-h"><h2>{requests.length > 0 && <span className="dot-hot" aria-hidden />}<Icon n="bell" s={20} /> Αιτήματα ραντεβού{requests.length ? <span className="ag-n hot">{requests.length}</span> : null}</h2>
              {requests.length > 3 && <Link href="/epixeirisi/rantevou?katastasi=nea">Όλα <Icon n="chevron" s={14} /></Link>}</div>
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
            <div className="ag-h"><h2><Icon n="cal" s={20} /> Σήμερα <small className="meta">{dayLong(t)}</small></h2>
              <Link href="/epixeirisi/rantevou?katastasi=imerologio">Ημερολόγιο <Icon n="chevron" s={14} /></Link></div>
            {todays.length ? (
              <ul className="dtoday">{todays.map((b) => {
                const [st, sic, cls] = stOf(b), c = cust(b);
                return (
                  <li key={b.id} className={`dt-${cls}`}>
                    <div className="dt-time"><Icon n="clock" s={15} />{b.slot_label || minText(athens(b.starts_at).min)}<small>έως {minText(athens(b.ends_at).min)}</small></div>
                    <div className="dt-main">
                      <p className="dt-svc"><Icon n={JOB_ICON[b.services?.kind ?? ""] ?? "wrench"} s={17} /><b>{b.services?.name ?? "Ραντεβού"}</b></p>
                      <p className="dt-sub">
                        {car(b) && <span><Icon n="car" s={14} />{car(b)}</span>}
                        <span><Icon n="user" s={14} />{c ? <Link href={c}>{who(b)}</Link> : who(b)}</span>
                        {b.address && <span><Icon n="pin" s={14} />Στον χώρο του πελάτη</span>}
                        {b.note && <span><Icon n="note" s={14} />«{b.note}»</span>}
                      </p>
                      <span className={`dt-st ${cls}`}><Icon n={sic} s={13} /> {st}</span>
                    </div>
                    <div className="dt-act">
                      <Link className="btn sm ok" href={`/epixeirisi/rantevou?katastasi=epomena&oloklirosi=${b.id}`} scroll={false}><Icon n="check" s={16} /> Ολοκλήρωση</Link>
                      {canReady(b, now) && !b.ready_at && act(b, "ready", <><Icon n="key" s={16} /> Για παραλαβή</>, "btn sm ghost bkc-r")}
                      {!b.ready_at && b.ends_at < now ? act(b, "no_show", <><Icon n="alert" s={16} /> Δεν ήρθε</>, "btn sm warn") : tel(b)}
                    </div>
                  </li>
                );
              })}</ul>
            ) : <p className="ag-empty"><Icon n="sun" s={18} /> Κανένα ραντεβού σήμερα.{next.length && !soon.some(([, r]) => r.length) ? <> Επόμενο: {dayLong(athens(next[0].starts_at).ymd)} στις {minText(athens(next[0].starts_at).min)}.</> : null}</p>}
            {soon.length > 0 && (
              <div className="dsoon">
                <h3><Icon n="clock" s={17} /> Επόμενες 3 μέρες</h3>
                {soon.map(([d, rows]) => (
                  <div key={d} className="dsoon-d">
                    <p className="dsoon-h"><b>{dayLong(d)}</b><span className="meta">{rows.length ? `${rows.length} ${rows.length === 1 ? "ραντεβού" : "ραντεβού"}` : "Κανένα ραντεβού"}</span></p>
                    {rows.length > 0 && <ul>{rows.map((b) => (
                      <li key={b.id}>
                        <span className="dsoon-t">{b.slot_label || minText(athens(b.starts_at).min)}</span>
                        <Icon n={JOB_ICON[b.services?.kind ?? ""] ?? "wrench"} s={15} />
                        <span className="dsoon-x"><b>{b.services?.name ?? "Ραντεβού"}</b>{car(b) && <> · {car(b)}</>} · {who(b)}</span>
                      </li>
                    ))}</ul>}
                  </div>
                ))}
              </div>
            )}
            {!live && <p className="meta">Οι οδηγοί κλείνουν ραντεβού μόλις εγκριθεί η σελίδα σου.</p>}
          </section>
        </div>

        <aside className="daside">
          {dl && (
            <section className="dqr">
              <h2><Icon n="qr" s={20} /> Μοίρασε το QR σου</h2>
              <p className="dqr-lead">Οι πελάτες σου γράφονται δωρεάν και <b>σε βρίσκουν ξανά στο κινητό τους</b>.</p>
              <div className="dqr-box">
                <div className="dqr-img" dangerouslySetInnerHTML={{ __html: qr }} />
                <ul>
                  <li><Icon n="bell" s={16} /><span>Τους θυμίζουμε <b>εμείς</b> πότε θέλουν service, ΚΤΕΟ και ασφάλεια. Χωρίς κόστος για σένα.</span></li>
                  <li><Icon n="cal" s={16} /><span>Κλείνουν το επόμενο ραντεβού <b>online</b>, χωρίς τηλέφωνα.</span></li>
                  <li><Icon n="star" s={16} /><span>Κάθε εγγραφή μετράει στις <b>συστάσεις</b> σου, για έκπτωση στο Pro.</span></li>
                </ul>
              </div>
              <ShareButtons url={dl} text={`👋 Γεια! Σου προτείνω το Tutumu, δωρεάν βιβλίο service για το αυτοκίνητό σου: λήξεις ΚΤΕΟ, ασφάλειας και service σε ένα μέρος, με υπενθύμιση. Από ${biz.name}.`} />
              <div className="dqr-more"><CopyLink url={dl} label="Link για πελάτες" compact /><QrFull svg={qr} title={`Σκάναρε και κράτα δωρεάν το βιβλίο service του αυτοκινήτου σου · ${biz.name}`} label="Πλήρης οθόνη" icon="qr" className="btn ghost sm" /></div>
              <Link className="dqr-n" href="/epixeirisi/systaseis"><span><Icon n="userplus" s={16} /> Έχεις φέρει <b>{refs?.drivers12 ?? 0}</b> {(refs?.drivers12 ?? 0) === 1 ? "οδηγό" : "οδηγούς"} · 12 μήνες</span><span className="dqr-nl">Συστάσεις <Icon n="chevron" s={14} /></span></Link>
            </section>
          )}
          <section className="dpromo">
            <div className="dpromo-h"><p><Icon n="percent" s={20} /><b>Προσφορές</b></p>
              <span className={`dpromo-n${promos.length ? " on" : ""}`}>{promos.length ? `${promos.length} ${promos.length === 1 ? "ενεργή" : "ενεργές"}` : "Καμία ενεργή"}</span></div>
            {promos.length ? (
              <ul>{promos.slice(0, 3).map((p) => { const n = daysTo(p.valid_until), soon = n <= 7; return (
                <li key={p.id} className={soon ? "soon" : ""}><span className="dpromo-t">{p.title}</span>
                  <span className="dpromo-d">{soon && <Icon n="alert" s={13} />}{n === 0 ? "λήγει σήμερα" : n === 1 ? "λήγει αύριο" : soon ? `λήγει σε ${n} μέρες` : `έως ${fmtDate(p.valid_until)}`}</span></li>
              ); })}</ul>
            ) : <p className="meta">Οι προσφορές φαίνονται στη σελίδα σου και στέλνονται σε οδηγούς που δέχονται προσφορές.</p>}
            {promos.some((p) => daysTo(p.valid_until) <= 7) && <p className="dpromo-w"><Icon n="alert" s={14} /> Λήγει σύντομα: ανανέωσέ τη ή φτιάξε νέα, για να μη μείνει άδεια η σελίδα σου.</p>}
            <div className="dopp-a"><Link className="btn sm" href="/epixeirisi/prosfores?nea=1"><Icon n="plus" s={15} /> Νέα προσφορά</Link>{promos.length > 0 && <Link className="btn sm ghost" href="/epixeirisi/prosfores">Όλες</Link>}</div>
          </section>
          {opp && (
            <section className="dopp">
              <p className="dopp-t"><Icon n={opp.icon} s={20} /><b>{opp.title}</b></p>
              <p className="meta">{opp.text}</p>
              {opp.who && opp.who.length > 0 && <p className="dopp-who">{opp.who.slice(0, 2).map((c) => <span key={c.key}>{c.name.split(" ")[0]}{c.name.split(" ")[1] ? ` ${c.name.split(" ")[1][0]}.` : ""}{c.cars[0] ? ` · ${c.cars[0].split(" · ")[0].split(" ").slice(-1)[0]}` : ""}</span>)}{opp.who.length > 2 && <span>+{opp.who.length - 2}</span>}</p>}
              {opp.who && opp.msg && <p className="meta">Το μήνυμα θα φτάσει σε <b>{oppReady} από {opp.who.length}</b>.</p>}
              <div className="dopp-a">
                {opp.who && opp.msg ? <BizMsgPop owners={oppOwners} invites={oppInv} total={opp.who.length} ready={oppReady} label={opp.label ?? "πελάτες"} text={opp.msg} promos={promos} /> : <Link className="btn sm" href={opp.cta[1]}>{opp.cta[0]}</Link>}
                {opp.more && <Link className="btn sm ghost" href={opp.more[1]}>{opp.more[0]}</Link>}
                {opp.who && opp.msg && <Link className="btn sm ghost" href={opp.cta[1] === "/epixeirisi/prosfores?nea=1" ? opp.cta[1] : "/epixeirisi/prosfores?nea=1"}><Icon n="percent" s={15} /> Προσφορά</Link>}
              </div>
            </section>
          )}
        </aside>
      </div>

      <BizStats sp={sp} rating={Number(biz.rating)} reviewCount={biz.review_count} />
      {!live && <p className="meta">Οι προβολές και οι επαφές αρχίζουν να μετράνε μόλις εγκριθεί η σελίδα.</p>}
    </>
  );
}
