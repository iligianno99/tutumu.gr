"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { book } from "@/app/(app)/rantevou/actions";
import { bookDays, dayNum, dayShort, daySlots, minText, type Busy } from "@/lib/bookings";
import { durText, type Business, type Service } from "@/lib/biz";
import { eur } from "@/lib/cars";

type Hours = Pick<Business, "id" | "slug" | "open_days" | "open_time" | "close_time" | "closed_dates" | "capacity">;

// Pick service, car, day and a free time. The database checks hours and capacity again on save.
export default function BookingForm({ biz, services, cars, busy, now, pre }: {
  biz: Hours; services: Service[]; cars: { id: string; label: string }[]; busy: Busy[]; now: { ymd: string; min: number }; pre?: string;
}) {
  const [svc, setSvc] = useState(services.find((s) => s.id === pre)?.id ?? services[0]?.id ?? "");
  const dur = services.find((s) => s.id === svc)?.duration_min ?? 60;
  const days = bookDays(biz);
  const withFree = days.filter((d) => daySlots(biz, d, dur, busy, now).some((x) => x.free));
  const [day, setDay] = useState(withFree[0] ?? days[0] ?? "");
  const [time, setTime] = useState("");
  const slots = day ? daySlots(biz, day, dur, busy, now) : [];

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
      <div className="days" role="radiogroup" aria-label="Μέρα">
        {days.map((d) => {
          const full = !withFree.includes(d);
          return (
            <button type="button" key={d} role="radio" aria-checked={d === day} className={d === day ? "on" : full ? "full" : undefined}
              onClick={() => { setDay(d); setTime(""); }}>
              <small>{dayShort(d)}</small><b>{dayNum(d)}</b>{full && <small>γεμάτο</small>}
            </button>
          );
        })}
      </div>

      <label>Ώρα <span className="opt">διάρκεια περίπου {durText(dur)}</span></label>
      {slots.some((s) => s.free) ? (
        <div className="slots" role="radiogroup" aria-label="Ώρα">
          {slots.map((s) => (
            <button type="button" key={s.t} role="radio" aria-checked={time === minText(s.t)} disabled={!s.free}
              className={time === minText(s.t) ? "on" : undefined} onClick={() => setTime(minText(s.t))}>{minText(s.t)}</button>
          ))}
        </div>
      ) : <p className="meta">Δεν υπάρχει ελεύθερη ώρα αυτή τη μέρα. Διάλεξε άλλη.</p>}

      <label htmlFor="note">Σημείωση <span className="opt">προαιρετικό</span></label>
      <textarea id="note" name="note" rows={2} maxLength={500} placeholder="π.χ. ακούγεται θόρυβος στα φρένα" />
      <button className="btn full lg" disabled={!time}><Icon n="cal" s={18} /> {time ? `Κλείσε για ${dayNum(day)} στις ${time}` : "Διάλεξε ώρα"}</button>
      <p className="meta center">Η επιχείρηση επιβεβαιώνει το ραντεβού και σου στέλνουμε ειδοποίηση.</p>
    </form>
  );
}
