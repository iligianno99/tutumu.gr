"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import BrandSelect from "@/components/BrandSelect";
import DateInput from "@/components/DateInput";
import { KTEO_MONTHS, dueChanges } from "@/components/JobForm";
import DueChoice from "@/components/DueChoice";
import KindPicker from "@/components/KindPicker";
import Icon from "@/components/Icon";
import { isPlate, maskPlate } from "@/lib/plate";
import Loader from "@/components/Loader";
import PlateInput from "@/components/PlateInput";
import { addEntry, carDues, findDriver, type FoundDriver } from "@/app/(app)/epixeirisi/actions";
import { bookDays, dayNum, dayShort, daySlots, dayWindows, minText, type Busy } from "@/lib/bookings";
import { durText, type Business, type Service } from "@/lib/biz";
import { eur, fmtDate, today } from "@/lib/cars";

type Hours = Pick<Business, "open_days" | "open_time" | "close_time" | "week_hours" | "closed_dates" | "capacity" | "booking_mode" | "booking_windows">;

// A business records a booking or a finished job: find the driver (exact email or mobile), pick the car, fill in the rest.
// Someone without an account gets an invitation.
export default function NewEntry({ hours, services, kinds, busy, now, preset, start }: {
  hours: Hours; services: Service[]; kinds: [string, string][]; busy: Busy[]; now: { ymd: string; min: number }; preset?: FoundDriver;
  start?: { day: string; time: string }; // from a tap on the calendar: preselect that day and time when free
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [busy2, setBusy2] = useState(false);
  const [err, setErr] = useState("");
  const [found, setFound] = useState<FoundDriver | null | undefined>(preset); // undefined = not searched yet, null = no account
  const [car, setCar] = useState(preset ? preset.cars[0]?.id ?? "" : "new");
  const noBook = hours.booking_mode === "none", wmode = hours.booking_mode === "windows";
  const [type, setType] = useState<"booking" | "job">(noBook ? "job" : "booking");
  const [svc, setSvc] = useState(services[0]?.id ?? "");
  const [jk, setJk] = useState(kinds[0]?.[0] ?? "");
  const [kteoM, setKteoM] = useState(24);
  const [doneOn, setDoneOn] = useState(today());
  // The chosen car's current due dates (registered drivers only), to show what a job changes.
  const [dues, setDues] = useState<{ kind: string; due_on: string }[] | null>(null);
  const ownerId = found?.id, carId = found && car && car !== "new" ? car : "";
  useEffect(() => {
    setDues(null);
    if (!ownerId || !carId) return;
    let live = true;
    carDues(ownerId, carId).then((d) => { if (live) setDues(d); }).catch(() => {});
    return () => { live = false; };
  }, [ownerId, carId]);
  const dur = services.find((s) => s.id === svc)?.duration_min ?? 60;
  const atCustomer = !!services.find((s) => s.id === svc)?.at_customer; // the business goes to the customer
  const days = bookDays(hours);
  const hasFree = (d: string) => (hours.booking_mode === "windows" ? dayWindows(hours.booking_windows ?? [], d, busy, now) : daySlots(hours, d, dur, busy, now)).some((x) => x.free);
  const [day, setDay] = useState(() => (start && days.includes(start.day) ? start.day : days.find(hasFree) ?? days[0] ?? ""));
  const [time, setTime] = useState(() => {
    if (!start || !days.includes(start.day) || wmode) return "";
    const m = Number(start.time.slice(0, 2)) * 60 + Number(start.time.slice(3, 5));
    return daySlots(hours, start.day, dur, busy, now).some((x) => x.free && x.t === m) ? start.time : "";
  });
  const slots = day && !wmode ? daySlots(hours, day, dur, busy, now) : [];
  const dayWins = day && wmode ? dayWindows(hours.booking_windows ?? [], day, busy, now) : [];
  const win = dayWins.find((w) => `${w.start}-${w.end}` === time);
  const isEmail = q.includes("@");
  const plateQ = !isEmail && /[a-zα-ω]/i.test(q) && isPlate(maskPlate(q)) ? maskPlate(q) : "";

  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy2(true); setErr("");
    try {
      const r = await findDriver(q);
      if (!r.ok) setErr(r.error);
      else { setFound(r.driver); setCar(r.driver ? r.driver.cars[0]?.id ?? "" : "new"); }
    } catch { setErr("Δεν υπάρχει σύνδεση. Δοκίμασε ξανά."); }
    setBusy2(false);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, ph = form.elements.namedItem("phone") as HTMLInputElement | null, em = form.elements.namedItem("email") as HTMLInputElement | null;
    if (ph && !ph.value.trim() && !em?.value.trim()) { ph.setCustomValidity("Γράψε κινητό ή email, για να του στείλεις την πρόσκληση."); form.reportValidity(); return; }
    const f = new FormData(form);
    const sname = services.find((s) => s.id === f.get("service"))?.name;
    f.set("summary", type === "booking"
      ? `ραντεβού${sname ? ` για «${sname}»` : ""} στις ${fmtDate(day).slice(0, 5)}, ${win ? `${win.label} ${win.start}–${win.end}` : time}`
      : `${f.get("title") || sname || kinds.find(([k]) => k === f.get("job_kind"))?.[1] || "εργασία"} στις ${fmtDate(String(f.get("done_on") || today()))}`);
    setBusy2(true); setErr("");
    try {
      const r = await addEntry(f);
      if (!r.ok) { setErr(r.error); setBusy2(false); return; }
      router.push(r.href);
      router.refresh();
    } catch { setErr("Δεν υπάρχει σύνδεση. Δοκίμασε ξανά."); setBusy2(false); }
  }

  return (
    <div className="ne">
      {busy2 && <Loader />}
      {err && <p className="err" role="alert">{err}</p>}

      {!preset && found === null && (
        <div className="ne-head">
          <span className="ne-lbl"><span className="ne-n">1</span> Νέος πελάτης</span>
          <button type="button" className="btn ghost sm" onClick={() => { setErr(""); setFound(undefined); }}><Icon n="search" s={16} /> Αναζήτηση</button>
        </div>
      )}
      {!preset && found !== null && (
        <form onSubmit={search} className="ne-find">
          <label htmlFor="ne-q"><span className="ne-n">1</span> Πελάτης</label>
          <div className="ne-row">
            <input id="ne-q" value={q} onChange={(e) => { setQ(e.target.value); setFound(undefined); }} placeholder="Πινακίδα, κινητό ή email" inputMode={isEmail ? "email" : "text"} autoComplete="off" required />
            <button className="btn"><Icon n="search" s={18} /> Αναζήτηση</button>
          </div>
          <p className="meta">Γράψε ολόκληρη την πινακίδα <b>με ελληνικά γράμματα</b> (π.χ. ΙΚΧ1234), ή το κινητό ή το email. Με την πινακίδα βρίσκεις κατευθείαν το αυτοκίνητο και τον οδηγό.</p>
          {found === undefined && (
            <div className="ne-new">
              <p><b>Νέος πελάτης;</b> Αν δεν έχει λογαριασμό στο Tutumu, τον φτιάχνεις εσύ: όνομα, κινητό ή email και αυτοκίνητο. Με email του στέλνουμε εμείς την πρόσκληση· με κινητό τη στέλνεις εσύ με ένα πάτημα από WhatsApp, Viber ή SMS.</p>
              <button type="button" className="btn ghost sm" onClick={() => { setErr(""); setFound(null); setCar("new"); }}><Icon n="plus" s={16} /> Φτιάξε νέο πελάτη</button>
            </div>
          )}
        </form>
      )}

      {found && !found.cars.length ? (
        <div className="ne-none"><Icon n="info" s={18} /><p><b>Δεν υπάρχει ακόμα αυτοκίνητο στο γκαράζ{found.name ? ` του λογαριασμού «${found.name}»` : ""}.</b> Ζήτα από τον πελάτη να το προσθέσει στο Tutumu και ξαναψάξε. Αυτοκίνητο περνάς μόνο σε πελάτη που καταχωρείς εσύ, χωρίς λογαριασμό.</p></div>
      ) : found !== undefined && (
        <form onSubmit={submit} className="job-f ne-f">
          {found ? (
            <>
              <input type="hidden" name="owner" value={found.id} />
              <p className="ne-who"><Icon n="user" s={18} /> <b>{found.name || "Οδηγός"}</b> <span className="meta">{found.by_plate ? "ιδιοκτήτης του αυτοκινήτου, έχει λογαριασμό στο Tutumu" : "έχει λογαριασμό στο Tutumu"}</span></p>
              <label><span className="ne-n">2</span> Αυτοκίνητο</label>
              <div className="ne-cars">
                {found.cars.map((c) => (
                  <label key={c.id} className={`ne-car${car === c.id ? " on" : ""}`}><input type="radio" name="car" value={c.id} checked={car === c.id} onChange={() => setCar(c.id)} />
                    <b>{c.brand} {c.model}</b><span className="meta">{c.plate}{c.year ? ` · ${c.year}` : ""}</span></label>
                ))}
              </div>
              {!found.by_plate && <p className="meta">Δεν είναι εδώ το αυτοκίνητο; Το προσθέτει ο ίδιος ο οδηγός στο γκαράζ του.</p>}
            </>
          ) : (
            <>
              <p className="meta ne-inv"><Icon n="info" s={16} /> <span>{plateQ ? <><b>Η πινακίδα {plateQ} δεν είναι σε λογαριασμό.</b> </> : q.trim() ? <><b>Δεν βρέθηκε λογαριασμός.</b> </> : null}Με email του στέλνουμε εμείς την πρόσκληση. Με κινητό, μετά την αποθήκευση τη στέλνεις εσύ με ένα πάτημα (WhatsApp, Viber, SMS).</span></p>
              <label htmlFor="ne-name">Όνομα πελάτη</label>
              <input id="ne-name" name="name" autoFocus required maxLength={80} placeholder="π.χ. Γιώργος Παπαδόπουλος" />
              <div className="two">
                <div><label htmlFor="ne-phone">Κινητό</label><input id="ne-phone" type="tel" onInput={(e) => e.currentTarget.setCustomValidity("")} autoComplete="off" name="phone" inputMode="tel" maxLength={20} defaultValue={isEmail || plateQ ? "" : q.trim()} placeholder="69…" /></div>
                <div><label htmlFor="ne-email">Email</label><input id="ne-email" onInput={() => (document.getElementById("ne-phone") as HTMLInputElement | null)?.setCustomValidity("")} name="email" type="email" maxLength={120} defaultValue={isEmail ? q.trim() : ""} placeholder="προαιρετικό" /></div>
              </div>
              <label><span className="ne-n">2</span> Αυτοκίνητο</label>
            </>
          )}

          {!found && (
            <div className="ne-newcar">
              <div className="two">
                <div><label htmlFor="brand">Μάρκα</label><BrandSelect value="" name="brand" /></div>
                <div><label htmlFor="model">Μοντέλο</label><input id="model" name="model" required maxLength={60} placeholder="π.χ. Yaris" /></div>
              </div>
              <div className="two">
                <div><label htmlFor="plate">Πινακίδα</label><PlateInput defaultValue={plateQ} /></div>
                <div><label htmlFor="year">Χρονολογία <span className="opt">προαιρετικό</span></label><input id="year" name="year" inputMode="numeric" maxLength={4} placeholder="2018" /></div>
              </div>
            </div>
          )}

          <label><span className="ne-n">3</span> Τι καταχωρείς</label>
          {noBook ? <p className="meta">Έχεις επιλέξει «Χωρίς ραντεβού», οπότε καταχωρείς εργασία. Το αλλάζεις στο Ωράριο και ραντεβού.</p> : <div className="seg" role="radiogroup">
            <button type="button" role="radio" aria-checked={type === "booking"} className={type === "booking" ? "on" : undefined} onClick={() => { setType("booking"); if (!svc) setSvc(services[0]?.id ?? ""); }}><Icon n="cal" s={16} /> Ραντεβού</button>
            <button type="button" role="radio" aria-checked={type === "job"} className={type === "job" ? "on" : undefined} onClick={() => setType("job")}><Icon n="check" s={16} /> Εργασία</button>
          </div>}
          <input type="hidden" name="type" value={type} />

          {services.length > 0 && (
            <>
              <label htmlFor="service">Υπηρεσία</label>
              <select id="service" name="service" value={svc} onChange={(e) => { setSvc(e.target.value); setTime(""); }}>
                {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {durText(s.duration_min)}{Number(s.price) > 0 ? ` · από ${eur(Number(s.price))}` : ""}</option>)}
                {type === "job" && <option value="">Άλλη εργασία</option>}
              </select>
            </>
          )}

          {type === "booking" ? (
            <>
              <label>Μέρα</label>
              <div className="days">{days.map((d) => (
                <button type="button" key={d} className={d === day ? "on" : undefined} onClick={() => { setDay(d); setTime(""); }}><small>{dayShort(d)}</small><b>{dayNum(d)}</b></button>
              ))}</div>
              <input className="vh-req" name="day" value={day} onChange={() => {}} required inputMode="none" tabIndex={-1} aria-label="Μέρα" data-err="Διάλεξε μέρα." />
              {wmode ? (
                <>
                  <label>Χρονικό παράθυρο</label>
                  {dayWins.some((w) => w.free) ? (
                    <div className="win-pick">{dayWins.map((w) => {
                      const k = `${w.start}-${w.end}`;
                      return <button type="button" key={k} disabled={!w.free} className={time === k ? "on" : undefined} onClick={() => setTime(k)}><b>{w.label}</b><span>{w.start}–{w.end}{!w.free ? " · γεμάτο" : ""}</span></button>;
                    })}</div>
                  ) : <p className="meta">Δεν υπάρχει ελεύθερο παράθυρο αυτή τη μέρα.</p>}
                </>
              ) : (
                <>
                  <label>Ώρα <span className="opt">διάρκεια {durText(dur)}</span></label>
                  {slots.some((s) => s.free) ? (
                    <div className="slots">{slots.map((s) => (
                      <button type="button" key={s.t} disabled={!s.free} className={time === minText(s.t) ? "on" : undefined} onClick={() => setTime(minText(s.t))}>{minText(s.t)}</button>
                    ))}</div>
                  ) : <p className="meta">Δεν υπάρχει ελεύθερη ώρα αυτή τη μέρα.</p>}
                </>
              )}
              <input className="vh-req" name="time" value={time} onChange={() => {}} required inputMode="none" tabIndex={-1} aria-label="Ώρα" data-err={wmode ? "Διάλεξε χρονικό παράθυρο." : "Διάλεξε ώρα."} />
              {atCustomer && (
                <>
                  <label htmlFor="ne-address">Διεύθυνση πελάτη</label>
                  <input id="ne-address" name="address" required maxLength={200} autoComplete="off" placeholder="Οδός, αριθμός, περιοχή"
                    data-err="Γράψε πού θα είναι το αυτοκίνητο." />
                </>
              )}
              <label htmlFor="note">Σημείωση <span className="opt">προαιρετικό</span></label>
              <textarea id="note" name="note" rows={2} maxLength={500} placeholder="π.χ. θόρυβος στα φρένα" />
              <button className="btn full lg" disabled={!time}>{!time ? (wmode ? "Διάλεξε παράθυρο" : "Διάλεξε ώρα") : `Καταχώριση ραντεβού ${dayNum(day)} ${win ? win.label : time}`}</button>
            </>
          ) : (
            <>
              {(!services.length || !svc) && (
                <>
                  <label htmlFor="job_kind">Είδος εργασίας</label>
                  <KindPicker id="job_kind" name="job_kind" kinds={kinds} value={jk} onChange={setJk} />
                  <label htmlFor="title">Περιγραφή <span className="opt">προαιρετικό</span></label>
                  <input id="title" name="title" maxLength={120} placeholder="π.χ. Αλλαγή τακακιών μπροστά" />
                </>
              )}
              <div className="two">
                <div><label htmlFor="done_on">Ημερομηνία</label><DateInput id="done_on" name="done_on" value={doneOn} onChange={setDoneOn} max={today()} required /></div>
                <div><label htmlFor="km">Χιλιόμετρα</label><input id="km" name="km" inputMode="numeric" maxLength={9} placeholder="85000" /></div>
              </div>
              {((services.length && svc ? services.find((x) => x.id === svc)?.kind : jk) === "kteo") && (
                <fieldset className="kteo-m">
                  <legend>Πότε είναι το επόμενο ΚΤΕΟ;</legend>
                  {KTEO_MONTHS.map(([n, l]) => <label key={n} className="check"><input type="radio" name="next_months" value={n} checked={kteoM === n} onChange={() => setKteoM(n)} /> <span>{l}</span></label>)}
                </fieldset>
              )}
              {(() => {
                const jobKind = (services.length && svc ? services.find((x) => x.id === svc)?.kind : jk) ?? "custom";
                if (dues) return <DueChoice key={`${carId}-${jobKind}`} changes={dueChanges(jobKind, doneOn, dues, kteoM)} whose="στο αυτοκίνητο του πελάτη" />;
                return jobKind === "service" ? <DueChoice key={`g-${jobKind}`} changes={dueChanges(jobKind, doneOn, [], kteoM)} packOnly /> : null;
              })()}
              <label htmlFor="cost">Κόστος (€)</label>
              <input id="cost" name="cost" inputMode="decimal" maxLength={12} placeholder="0,00" />
              <label htmlFor="comment">Τι έγινε <span className="opt">το βλέπει ο πελάτης στο βιβλίο service</span></label>
              <textarea id="comment" name="comment" rows={2} maxLength={1000} placeholder="π.χ. Λάδια 5W-30 και φίλτρα" />
              <label className="check imp-check"><input type="checkbox" name="important" />
                <span><b>Σημαντική εργασία</b><small>π.χ. ιμάντας, συμπλέκτης, φρένα, μηχανή.</small></span></label>
              <button className="btn full lg">Καταχώριση εργασίας</button>
            </>
          )}
          {!found && <p className="meta center">Μετά θα μπορείς να του στείλεις την πρόσκληση και με Viber, WhatsApp ή SMS.</p>}
        </form>
      )}
    </div>
  );
}
