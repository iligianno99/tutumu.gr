"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { BOOKING_MODES, type BookingMode, type TimeWindow } from "@/lib/biz";

const TIMES = Array.from({ length: 37 }, (_, i) => { const m = 300 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }); // 05:00–23:00
const NEW_WIN: TimeWindow = { label: "", start: "17:00", end: "20:00", cars: 2 };

// How drivers book: exact time, a time window the business defines, or not online at all.
export default function BookingModeFields({ mode: m0, windows: w0, capacity }: { mode: BookingMode; windows: TimeWindow[]; capacity: number }) {
  const [mode, setMode] = useState<BookingMode>(m0);
  const [wins, setWins] = useState<TimeWindow[]>(w0.length ? w0 : [{ ...NEW_WIN, label: "Πρωί", start: "08:00", end: "12:00" }]);
  const set = (i: number, k: keyof TimeWindow, v: string) => setWins(wins.map((w, j) => (j === i ? { ...w, [k]: k === "cars" ? Number(v) : v } : w)));

  return (
    <>
      <fieldset><legend>Πώς κλείνουν ραντεβού οι οδηγοί</legend>
        <div className="mode-pick">{BOOKING_MODES.map(([k, t, d]) => (
          <label key={k} className={mode === k ? "on" : undefined}>
            <input type="radio" name="booking_mode" value={k} checked={mode === k} onChange={() => setMode(k)} />
            <span><b>{t}</b><small>{d}</small></span>
          </label>
        ))}</div>
      </fieldset>

      {mode === "slots" && (
        <>
          <label htmlFor="capacity">Πόσα αυτοκίνητα εξυπηρετείς την ίδια ώρα</label>
          <select id="capacity" name="capacity" defaultValue={capacity}>{Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}</select>
          <p className="meta">Δεν κλείνονται περισσότερα ραντεβού την ίδια ώρα από όσα χωράνε. Οι ώρες βγαίνουν ανά μισάωρο μέσα στο ωράριο.</p>
        </>
      )}

      {mode === "windows" && (
        <div className="win-ed">
          <p className="meta">Δώσε όνομα, ώρες και πόσα αυτοκίνητα παίρνεις σε κάθε παράθυρο. Τα παράθυρα δεν πρέπει να επικαλύπτονται.</p>
          {wins.map((w, i) => (
            <div key={i} className="win-row">
              <div className="win-l"><label htmlFor={`wl${i}`}>Όνομα</label>
                <input id={`wl${i}`} name="w_label" value={w.label} maxLength={30} required placeholder="π.χ. Απόγευμα" onChange={(e) => set(i, "label", e.target.value)} /></div>
              <div className="win-s"><label htmlFor={`ws${i}`}>Από</label>
                <select id={`ws${i}`} name="w_start" value={w.start} onChange={(e) => set(i, "start", e.target.value)}>{TIMES.map((t) => <option key={t}>{t}</option>)}</select></div>
              <div className="win-e"><label htmlFor={`we${i}`}>Έως</label>
                <select id={`we${i}`} name="w_end" value={w.end} onChange={(e) => set(i, "end", e.target.value)}>{TIMES.map((t) => <option key={t}>{t}</option>)}</select></div>
              <div className="win-c"><label htmlFor={`wc${i}`}>Αυτοκίνητα</label>
                <select id={`wc${i}`} name="w_cars" value={w.cars} onChange={(e) => set(i, "cars", e.target.value)}>{Array.from({ length: 30 }, (_, n) => n + 1).map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
              {wins.length > 1 && <button type="button" className="ibtn win-x" aria-label={`Αφαίρεση ${w.label || "παραθύρου"}`} onClick={() => setWins(wins.filter((_, j) => j !== i))}><Icon n="x" s={18} /></button>}
            </div>
          ))}
          {wins.length < 8 && <button type="button" className="btn ghost sm" onClick={() => setWins([...wins, NEW_WIN])}><Icon n="plus" s={16} /> Παράθυρο</button>}
        </div>
      )}

      {mode === "none" && <p className="meta">Στη σελίδα σου δεν θα φαίνεται κράτηση. Οι οδηγοί βλέπουν τα κουμπιά Κλήση, Viber, WhatsApp και Email. Μπορείς ακόμα να καταχωρείς εργασίες στους πελάτες σου.</p>}
    </>
  );
}
