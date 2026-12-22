"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { setBookingStatus } from "@/app/(app)/epixeirisi/actions";
import { addDays, athens, minText, STATUS, type BookingStatus } from "@/lib/bookings";
import { dayRanges, type Business } from "@/lib/biz";

export type CalEvent = {
  id: string; starts_at: string; ends_at: string; slot_label: string; status: BookingStatus; title: string;
  cust: string; guest: boolean; car: string; phone: string; address: string; note: string; custHref: string | null;
};
type View = "day" | "n" | "week" | "month";
type Hours = Pick<Business, "open_days" | "open_time" | "close_time" | "week_hours">;

const VIEWS: [View, string][] = [["day", "Μέρα"], ["n", "μέρες"], ["week", "Εβδομάδα"], ["month", "Μήνας"]];
const NS = [2, 3, 4, 5, 6];
const WD = ["Κυρ", "Δευ", "Τρί", "Τετ", "Πέμ", "Παρ", "Σάβ"];
const MON = ["Ιανουάριος", "Φεβρουάριος", "Μάρτιος", "Απρίλιος", "Μάιος", "Ιούνιος", "Ιούλιος", "Αύγουστος", "Σεπτέμβριος", "Οκτώβριος", "Νοέμβριος", "Δεκέμβριος"];
const MON_G = ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου", "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"];
const HOUR = 52; // px per hour
const dow = (ymd: string) => new Date(`${ymd}T12:00:00Z`).getUTCDay();
const dnum = (ymd: string) => Number(ymd.slice(8, 10));
const monday = (ymd: string) => addDays(ymd, -((dow(ymd) + 6) % 7));
const hmMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// Google-Calendar-like view of a business's bookings: day, 3 days, week, month; tap a booking for quick actions,
// tap an empty slot to add a booking at that time. Data covers [from, to]; going outside reloads from the server.
export default function BizCalendar({ events, hours, today, nowMin, date: d0, view: v0, n: n0, from, to, canAdd }: {
  events: CalEvent[]; hours: Hours; today: string; nowMin: number; date: string; view: View | ""; n: number; from: string; to: string; canAdd: boolean;
}) {
  const router = useRouter();
  const [view, setView] = useState<View>(v0 || "week");
  const [date, setDate] = useState(d0);
  const [open, setOpen] = useState<CalEvent | null>(null);
  const [n, setN] = useState(NS.includes(n0) ? n0 : 3); // days shown by the «N μέρες» view, chosen by the user

  // Phones start on the day view (like Google Calendar) unless the URL names a view.
  useEffect(() => { if (!v0 && window.innerWidth < 700) setView("day"); }, [v0]);
  useEffect(() => {
    const u = new URL(window.location.href);
    u.searchParams.set("vw", view); u.searchParams.set("d", date);
    if (view === "n") u.searchParams.set("n", String(n)); else u.searchParams.delete("n");
    window.history.replaceState(null, "", u.toString());
  }, [view, date, n]);

  const days = useMemo(() => {
    if (view === "day") return [date];
    if (view === "n") return Array.from({ length: n }, (_, i) => addDays(date, i));
    if (view === "week") { const m = monday(date); return Array.from({ length: 7 }, (_, i) => addDays(m, i)); }
    const first = `${date.slice(0, 8)}01`, start = monday(first);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [view, date, n]);

  function go(d: string) {
    const first = monday(`${d.slice(0, 8)}01`);
    const need = view === "month" ? [first, addDays(first, 41)] : view === "week" ? [monday(d), addDays(monday(d), 6)] : [d, addDays(d, view === "n" ? n - 1 : 0)];
    setDate(d);
    if (need[0] < from || need[1] > to) router.push(`/epixeirisi/rantevou?katastasi=imerologio&vw=${view}${view === "n" ? `&n=${n}` : ""}&d=${d}`);
  }
  const step = (n: number) => {
    if (view === "month") { const [y, m] = date.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); go(t.toISOString().slice(0, 10)); }
    else go(addDays(date, n * (view === "day" ? 1 : view === "n" ? n : 7)));
  };

  const byDay = useMemo(() => {
    const m: Record<string, (CalEvent & { s: number; e: number })[]> = {};
    for (const ev of events) {
      const s = athens(ev.starts_at), e = athens(ev.ends_at);
      (m[s.ymd] ??= []).push({ ...ev, s: s.min, e: e.ymd === s.ymd ? Math.max(e.min, s.min + 15) : 24 * 60 });
    }
    for (const k in m) m[k].sort((x, y) => x.s - y.s || y.e - x.e);
    return m;
  }, [events]);

  // Visible hours: the widest opening hours of the week, widened to fit any booking shown, 1 hour of margin.
  const [h0, h1] = useMemo(() => {
    let lo = 24 * 60, hi = 0;
    for (let d = 0; d < 7; d++) for (const [s, e] of dayRanges(hours, d)) { lo = Math.min(lo, hmMin(s)); hi = Math.max(hi, hmMin(e)); }
    if (lo >= hi) { lo = 8 * 60; hi = 20 * 60; }
    for (const d of days) for (const ev of byDay[d] ?? []) { lo = Math.min(lo, ev.s); hi = Math.max(hi, ev.e); }
    return [Math.max(0, Math.floor(lo / 60) - 1), Math.min(24, Math.ceil(hi / 60) + 1)];
  }, [hours, days, byDay]);

  const title = view === "month" ? `${MON[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`
    : view === "day" ? `${WD[dow(date)]} ${dnum(date)} ${MON_G[Number(date.slice(5, 7)) - 1]}`
    : days[0].slice(0, 7) === days[days.length - 1].slice(0, 7) ? `${MON[Number(days[0].slice(5, 7)) - 1]} ${days[0].slice(0, 4)}`
    : `${MON[Number(days[0].slice(5, 7)) - 1].slice(0, 3)} – ${MON[Number(days[days.length - 1].slice(5, 7)) - 1].slice(0, 3)} ${days[days.length - 1].slice(0, 4)}`;
  const q = view === "n" ? `&n=${n}` : "";
  const addHref = (d: string, t: string) => `/epixeirisi/rantevou?katastasi=imerologio&vw=${view}${q}&d=${date}&nea=1&ora=${d}T${t}`;
  const hidden = (k: string, v: string) => <input type="hidden" name={k} value={v} />;
  const act = (ev: CalEvent, status: string, label: React.ReactNode, cls: string) => (
    <form action={setBookingStatus}><Pending />{hidden("id", ev.id)}{hidden("status", status)}{hidden("tab", "imerologio")}{hidden("vw", view)}{hidden("n", String(n))}{hidden("d", date)}
      <button className={cls}>{label}</button></form>
  );

  return (
    <div className="cal">
      <div className="cal-bar">
        <div className="cal-nav">
          <button type="button" className="btn ghost sm" onClick={() => go(today)}>Σήμερα</button>
          <button type="button" className="ibtn" aria-label="Προηγούμενο" onClick={() => step(-1)}><Icon n="back" s={18} /></button>
          <button type="button" className="ibtn cal-fwd" aria-label="Επόμενο" onClick={() => step(1)}><Icon n="back" s={18} /></button>
          <h2>{title}</h2>
        </div>
        <div className="cal-views" role="group" aria-label="Προβολή">
          {VIEWS.map(([k, l]) => k === "n" ? (
            <span key={k} className={`cal-nd${view === "n" ? " on" : ""}`}>
              <select aria-label="Πόσες μέρες" value={n} onChange={(e) => { setN(Number(e.target.value)); setView("n"); }} onClick={() => setView("n")}>
                {NS.map((x) => <option key={x} value={x}>{x}</option>)}
              </select> {l}
            </span>
          ) : <button key={k} type="button" className={view === k ? "on" : undefined} aria-pressed={view === k} onClick={() => setView(k)}>{l}</button>)}
        </div>
      </div>

      {view === "month" ? (
        <div className="cal-month">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d} className="cal-mh">{WD[d]}</div>)}
          {days.map((d) => {
            const evs = byDay[d] ?? [];
            return (
              <div key={d} className={`cal-mc${d.slice(5, 7) !== date.slice(5, 7) ? " out" : ""}${d === today ? " today" : ""}`}>
                <button type="button" className="cal-mn" onClick={() => { setDate(d); setView("day"); }} aria-label={`Μέρα ${dnum(d)}`}>{dnum(d)}</button>
                {evs.slice(0, 3).map((ev) => (
                  <button key={ev.id} type="button" className={`cal-chip st-${ev.status}`} onClick={() => setOpen(ev)}>
                    <span>{minText(ev.s)}</span> {ev.cust}
                  </button>
                ))}
                {evs.length > 3 ? <button type="button" className="cal-more" onClick={() => { setDate(d); setView("day"); }}>+{evs.length - 3} ακόμα</button> : null}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="cal-grid" style={{ ["--cols" as string]: days.length }}>
          <div className="cal-head">
            <div className="cal-gut" />
            {days.map((d) => (
              <button key={d} type="button" className={`cal-dh${d === today ? " today" : ""}`} onClick={() => { setDate(d); setView("day"); }}>
                <small>{WD[dow(d)]}</small><b>{dnum(d)}</b>
              </button>
            ))}
          </div>
          <div className="cal-body" style={{ height: (h1 - h0) * HOUR }}>
            <div className="cal-gut">{Array.from({ length: h1 - h0 }, (_, i) => <span key={i} style={{ top: i * HOUR }}>{i ? `${String(h0 + i).padStart(2, "0")}:00` : ""}</span>)}</div>
            {days.map((d) => {
              const evs = byDay[d] ?? [];
              // Overlapping bookings sit side by side: greedy lanes per cluster.
              const lanes: number[] = [], placed: { ev: (typeof evs)[0]; lane: number; of: number }[] = [];
              let cluster: { ev: (typeof evs)[0]; lane: number }[] = [], end = -1;
              const flush = () => { const of = Math.max(...cluster.map((c) => c.lane)) + 1; cluster.forEach((c) => placed.push({ ...c, of })); cluster = []; lanes.length = 0; };
              for (const ev of evs) {
                if (ev.s >= end && cluster.length) flush();
                let lane = lanes.findIndex((e) => e <= ev.s); if (lane < 0) { lane = lanes.length; lanes.push(ev.e); } else lanes[lane] = ev.e;
                cluster.push({ ev, lane }); end = Math.max(end, ev.e);
              }
              if (cluster.length) flush();
              const ranges = dayRanges(hours, dow(d));
              return (
                <div key={d} className={`cal-col${d === today ? " today" : ""}`}>
                  {Array.from({ length: (h1 - h0) * 2 }, (_, i) => {
                    const m = h0 * 60 + i * 30, t = minText(m);
                    const openNow = ranges.some(([s, e]) => m >= hmMin(s) && m < hmMin(e));
                    const past = d < today || (d === today && m + 30 <= nowMin);
                    return canAdd && openNow && !past
                      ? <Link key={i} href={addHref(d, t)} scroll={false} className="cal-slot" style={{ top: i * HOUR / 2 }} aria-label={`Νέο ραντεβού ${dnum(d)}/${d.slice(5, 7)} ${t}`} />
                      : <span key={i} className={`cal-slot${openNow ? "" : " closed"}`} style={{ top: i * HOUR / 2 }} />;
                  })}
                  {placed.map(({ ev, lane, of }) => (
                    <button key={ev.id} type="button" className={`cal-ev st-${ev.status}`} onClick={() => setOpen(ev)}
                      style={{ top: ((ev.s - h0 * 60) / 60) * HOUR + 1, height: Math.max(((ev.e - ev.s) / 60) * HOUR - 2, 22), left: `calc(${(lane / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 4px)` }}>
                      <b>{ev.cust}</b><span>{ev.slot_label || `${minText(ev.s)}–${minText(ev.e)}`} · {ev.title}</span>
                    </button>
                  ))}
                  {d === today && nowMin >= h0 * 60 && nowMin <= h1 * 60 ? <i className="cal-now" style={{ top: ((nowMin - h0 * 60) / 60) * HOUR }} /> : null}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <p className="cal-legend">
        {(["requested", "approved", "completed", "no_show"] as const).map((s) => <span key={s}><i className={`st-${s}`} /> {STATUS[s].label}</span>)}
        {canAdd ? <span className="meta">Πάτα σε κενή ώρα για νέο ραντεβού.</span> : null}
      </p>

      {open ? (
        <div className="modal cal-pop" role="dialog" aria-modal="true" aria-labelledby="cal-pop-h">
          <button type="button" className="modal-bg" aria-label="Κλείσιμο" onClick={() => setOpen(null)} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="cal-pop-h">{open.title}</h2><button type="button" className="ibtn dark" aria-label="Κλείσιμο" onClick={() => setOpen(null)}><Icon n="x" /></button></div>
            <span className={`bk-st ${STATUS[open.status].tone}`}>{STATUS[open.status].label}</span>
            <ul className="cal-facts">
              <li><Icon n="clock" s={17} /> {(() => { const s = athens(open.starts_at), e = athens(open.ends_at); return `${WD[dow(s.ymd)]} ${dnum(s.ymd)}/${s.ymd.slice(5, 7)} · ${open.slot_label ? `${open.slot_label} ` : ""}${minText(s.min)}–${minText(e.min)}`; })()}</li>
              <li><Icon n="user" s={17} /> {open.custHref ? <Link href={open.custHref}>{open.cust}</Link> : open.cust}{open.guest ? <span className="tag-inv">χωρίς λογαριασμό</span> : null}</li>
              {open.car ? <li><Icon n="car" s={17} /> {open.car}</li> : null}
              {open.address ? <li><Icon n="pin" s={17} /> <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(open.address)}`} target="_blank" rel="noopener">{open.address}</a></li> : null}
              {open.note ? <li><Icon n="note" s={17} /> «{open.note}»</li> : null}
            </ul>
            <div className="row bk-act">
              {open.status === "requested" ? <>{act(open, "approved", <><Icon n="check" s={16} /> Επιβεβαίωση</>, "btn sm ok")}{act(open, "cancelled", <><Icon n="x" s={16} /> Απόρριψη</>, "btn sm no")}</> : null}
              {open.status === "approved" ? <>
                <Link className="btn sm ok" href={`/epixeirisi/rantevou?katastasi=imerologio&vw=${view}${q}&d=${date}&oloklirosi=${open.id}`} scroll={false}><Icon n="check" s={16} /> Ολοκλήρωση</Link>
                {open.ends_at < new Date().toISOString() ? act(open, "no_show", "Δεν ήρθε", "btn sm warn") : act(open, "cancelled", "Ακύρωση", "btn sm no")}
              </> : null}
              {open.phone && open.status !== "completed" ? <a className="btn ghost sm" href={`tel:${open.phone}`}><Icon n="phone" s={16} /> Κλήση</a> : null}
              {open.custHref ? <Link className="btn ghost sm" href={open.custHref}><Icon n="user" s={16} /> Πελάτης</Link> : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
