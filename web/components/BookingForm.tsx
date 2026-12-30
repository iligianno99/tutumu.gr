"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import PhotoPick from "@/components/PhotoPick";
import { book } from "@/app/(app)/rantevou/actions";
import { bookDays, dayLong, dayNum, dayShort, daySlots, dayWindows, minText, type Busy } from "@/lib/bookings";
import { durText, type Business, type Service } from "@/lib/biz";
import { eur } from "@/lib/cars";

type Hours = Pick<Business, "id" | "slug" | "open_days" | "open_time" | "close_time" | "week_hours" | "closed_dates" | "capacity" | "booking_mode" | "booking_windows">;

// Pick service, car, day and a free time. The database checks hours and capacity again on save.
export default function BookingForm({ biz, services, cars, busy, now, pre, lastAddress = "" }: {
  biz: Hours; services: Service[]; cars: { id: string; label: string }[]; busy: Busy[]; now: { ymd: string; min: number }; pre?: string; lastAddress?: string;
}) {
  const [svc, setSvc] = useState(services.find((s) => s.id === pre)?.id ?? services[0]?.id ?? "");
  const dur = services.find((s) => s.id === svc)?.duration_min ?? 60;
  const atYou = !!services.find((s) => s.id === svc)?.at_customer; // the business comes to the driver
  const days = bookDays(biz);
  const wmode = biz.booking_mode === "windows";
  const wins = (d: string) => dayWindows(biz.booking_windows ?? [], d, busy, now);
  const withFree = days.filter((d) => (wmode ? wins(d) : daySlots(biz, d, dur, busy, now)).some((x) => x.free));
  const [day, setDay] = useState(withFree[0] ?? days[0] ?? "");
  const [time, setTime] = useState("");
  const strip = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ l: false, r: true });
  const edges = () => { const el = strip.current; if (el) setEdge({ l: el.scrollLeft > 4, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 }); };
  const move = (dir: number) => strip.current?.scrollBy({ left: dir * (strip.current.clientWidth - 80), behavior: "smooth" });
  useEffect(() => { edges(); window.addEventListener("resize", edges); return () => window.removeEventListener("resize", edges); }, []);
  useEffect(() => { // keep the chosen day in view (the first free day can be past the edge of the strip)
    const el = strip.current?.querySelector<HTMLElement>("button.on");
    if (el && strip.current) strip.current.scrollTo({ left: el.offsetLeft - strip.current.offsetLeft - 8, behavior: "smooth" });
  }, [day]);
  const slots = day && !wmode ? daySlots(biz, day, dur, busy, now) : [];
  const dayWins = day && wmode ? wins(day) : [];
  const win = dayWins.find((w) => `${w.start}-${w.end}` === time);

  return (
    <form action={book} className="job-f book-f"><Pending />
      <input type="hidden" name="biz" value={biz.id} />
      <input type="hidden" name="slug" value={biz.slug} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="time" value={time} />
      {services.length > 0 ? (
        <>
          <label htmlFor="service">Υπηρεσία</label>
          <select id="service" name="service" value={svc} onChange={(e) => { setSvc(e.target.value); setTime(""); }}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {durText(s.duration_min)}{Number(s.price) > 0 ? ` · από ${eur(Number(s.price))}` : ""}</option>)}
          </select>
        </>
      ) : <input type="hidden" name="service" value="" />}
      <label htmlFor="car">Αυτοκίνητο</label>
      <select id="car" name="car" defaultValue={cars[0]?.id}>{cars.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>

      <label>Μέρα</label>
      <div className={"days-w" + (edge.l ? " can-l" : "") + (edge.r ? " can-r" : "")}>
      <button type="button" className="days-arr l" aria-label="Προηγούμενες μέρες" onClick={() => move(-1)}><Icon n="chevron" s={18} /></button>
      <div className="days" role="radiogroup" aria-label="Μέρα" ref={strip} onScroll={edges}>
        {days.map((d) => {
          const full = !withFree.includes(d);
          return (
            <button type="button" key={d} role="radio" aria-checked={d === day} disabled={full} className={d === day ? "on" : full ? "full" : undefined}
              aria-label={`${dayLong(d)}${full ? ", γεμάτο" : ""}`} onClick={() => { setDay(d); setTime(""); }}>
              <small>{d === now.ymd ? "Σήμερα" : dayShort(d)}</small><b>{dayNum(d)}</b><small>{full ? "γεμάτο" : "\u00a0"}</small>
            </button>
          );
        })}
      </div>
      <button type="button" className="days-arr r" aria-label="Επόμενες μέρες" onClick={() => move(1)}><Icon n="chevron" s={18} /></button>
      </div>
      {day && <p className="day-sel"><Icon n="cal" s={16} /> <b>{dayLong(day)}</b>{day !== days[0] && withFree[0] === day && <span> · η πρώτη μέρα με ελεύθερη ώρα</span>}</p>}

      {wmode ? (
        <>
          <label>Πότε στις {dayNum(day)} <span className="opt">φέρνεις το αυτοκίνητο μέσα στο παράθυρο</span></label>
          {dayWins.some((w) => w.free) ? (
            <div className="win-pick" role="radiogroup" aria-label="Χρονικό παράθυρο">
              {dayWins.map((w) => {
                const k = `${w.start}-${w.end}`;
                return (
                  <button type="button" key={k} role="radio" aria-checked={time === k} disabled={!w.free} className={time === k ? "on" : undefined} onClick={() => setTime(k)}>
                    <b>{w.label}</b><span>{w.start}–{w.end}{!w.free ? " · γεμάτο" : ""}</span>
                  </button>
                );
              })}
            </div>
          ) : <p className="meta">Δεν υπάρχει ελεύθερο παράθυρο αυτή τη μέρα. Διάλεξε άλλη.</p>}
        </>
      ) : (<>
      <label>Ώρα για {dayNum(day)} <span className="opt">διάρκεια περίπου {durText(dur)}</span></label>
      {slots.some((s) => s.free) ? (
        <div className="slots" role="radiogroup" aria-label="Ώρα">
          {slots.map((s) => (
            <button type="button" key={s.t} role="radio" aria-checked={time === minText(s.t)} disabled={!s.free}
              className={time === minText(s.t) ? "on" : undefined} onClick={() => setTime(minText(s.t))}>{minText(s.t)}</button>
          ))}
        </div>
      ) : <p className="meta">Δεν υπάρχει ελεύθερη ώρα αυτή τη μέρα. Διάλεξε άλλη.</p>}
      </>)}

      {atYou && (
        <>
          <label htmlFor="address">Πού θα γίνει η υπηρεσία;</label>
          <input id="address" name="address" required maxLength={200} autoComplete="street-address" defaultValue={lastAddress}
            placeholder="Οδός, αριθμός, περιοχή" data-err="Γράψε τη διεύθυνση όπου θα είναι το αυτοκίνητο." />
          <p className="meta">Η επιχείρηση έρχεται σε εσένα: γράψε πού θα είναι το αυτοκίνητο.</p>
        </>
      )}
      <label htmlFor="note">Σημείωση <span className="opt">προαιρετικό</span></label>
      <textarea id="note" name="note" rows={2} maxLength={500} placeholder="π.χ. ακούγεται θόρυβος στα φρένα" />
      <label>Φωτογραφίες <span className="opt">προαιρετικό · για εκτίμηση από την επιχείρηση</span></label>
      <PhotoPick room={5} />
      <button className="btn full lg" disabled={!time}><Icon n="cal" s={18} /> {!time ? (wmode ? "Διάλεξε παράθυρο" : "Διάλεξε ώρα") : wmode ? `Κλείσε για ${dayNum(day)} · ${win?.label ?? ""}` : `Κλείσε για ${dayNum(day)} στις ${time}`}</button>
      <p className="meta center">Η επιχείρηση επιβεβαιώνει το ραντεβού και σου στέλνουμε ειδοποίηση.</p>
    </form>
  );
}
