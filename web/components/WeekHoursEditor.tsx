"use client";
import { useState } from "react";
import Icon from "@/components/Icon";
import { DAYS, WEEK, type WeekHours } from "@/lib/biz";

// Opening hours per day, with up to three ranges a day (e.g. 09:00–14:00 and 17:00–21:00). Sent as JSON in `week_hours`.
const TIMES = [...Array.from({ length: 76 }, (_, i) => { const m = 300 + i * 15; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }), "24:00"]; // 05:00–24:00
const MAX = 3;
const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const fromMin = (n: number) => (n >= 1440 ? "24:00" : `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`);

function problem(r: [string, string][]) {
  for (let i = 0; i < r.length; i++) {
    if (r[i][0] >= r[i][1]) return "Η ώρα κλεισίματος πρέπει να είναι μετά την ώρα ανοίγματος.";
    if (i > 0 && r[i][0] < r[i - 1][1]) return "Τα δύο ωράρια επικαλύπτονται.";
  }
  return "";
}

export default function WeekHoursEditor({ initial }: { initial: WeekHours }) {
  const [h, setH] = useState<WeekHours>(() => Object.fromEntries(WEEK.map((d) => [String(d), (initial[String(d)] ?? []).map(([s, e]) => [s.slice(0, 5), e.slice(0, 5)] as [string, string])])));
  const set = (d: number, r: [string, string][]) => setH({ ...h, [String(d)]: r });
  const sorted = (r: [string, string][]) => [...r].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const mon = h["1"] ?? [];
  return (
    <div className="wh">
      <input type="hidden" name="week_hours" value={JSON.stringify(Object.fromEntries(Object.entries(h).map(([d, r]) => [d, sorted(r)])))} />
      {WEEK.map((d) => {
        const r = h[String(d)] ?? [], open = r.length > 0, err = problem(sorted(r));
        const last = r[r.length - 1];
        return (
          <div key={d} className={`wh-day${open ? "" : " off"}`}>
            <div className="wh-h">
              <b>{DAYS[d]}</b>
              <label className="wh-sw"><input type="checkbox" checked={open} onChange={(e) => set(d, e.target.checked ? [["08:00", "17:00"]] : [])} />
                <span>{open ? "Ανοιχτά" : "Κλειστά"}</span></label>
            </div>
            {r.map(([s, e], i) => (
              <div key={i} className="wh-r">
                <select aria-label={`${DAYS[d]}: ανοίγεις`} value={s} onChange={(x) => set(d, r.map((y, j) => (j === i ? [x.target.value, y[1]] : y)))}>{TIMES.slice(0, -1).map((t) => <option key={t}>{t}</option>)}</select>
                <span aria-hidden>–</span>
                <select aria-label={`${DAYS[d]}: κλείνεις`} value={e} onChange={(x) => set(d, r.map((y, j) => (j === i ? [y[0], x.target.value] : y)))}>{TIMES.slice(1).map((t) => <option key={t}>{t}</option>)}</select>
                {r.length > 1 && <button type="button" className="ibtn" onClick={() => set(d, r.filter((_, j) => j !== i))} aria-label="Αφαίρεση ωραρίου"><Icon n="x" s={16} /></button>}
              </div>
            ))}
            {err && <p className="err">{err}</p>}
            {open && r.length < MAX && toMin(last[1]) < 1440 - 60 && (
              <button type="button" className="link-btn wh-add" onClick={() => { const s = Math.min(toMin(last[1]) + 60, 1440 - 60); set(d, [...r, [fromMin(s), fromMin(Math.min(s + 240, 1440))]]); }}>
                <Icon n="plus" s={16} /> Δεύτερο ωράριο (π.χ. απόγευμα)
              </button>
            )}
            {d === 1 && open && (
              <button type="button" className="link-btn wh-add" onClick={() => setH({ ...h, ...Object.fromEntries([2, 3, 4, 5].map((x) => [String(x), mon.map(([a, b]) => [a, b] as [string, string])])) })}>
                <Icon n="redo" s={16} /> Ίδιο ωράριο Τρίτη έως Παρασκευή
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
