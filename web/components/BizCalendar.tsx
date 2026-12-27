"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { moveBooking, setBookingStatus } from "@/app/(app)/epixeirisi/actions";
import { addDays, athens, canReady, minText, STATUS, statusOf, type BookingStatus } from "@/lib/bookings";
import { dayRanges, type Business, type TimeWindow } from "@/lib/biz";

export type CalEvent = {
  id: string; starts_at: string; ends_at: string; slot_label: string; status: BookingStatus; ready_at: string | null; title: string;
  cust: string; guest: boolean; car: string; phone: string; address: string; note: string; custHref: string | null;
};
type View = "day" | "n" | "week" | "month";
type Hours = Pick<Business, "open_days" | "open_time" | "close_time" | "week_hours" | "closed_dates" | "booking_mode" | "booking_windows">;
type Drag = { id: string; day: string; s: number; dur: number; ok: boolean };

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

// Google-Calendar-like view of a business's bookings: day, N days, week, month; tap a booking for quick actions,
// tap an empty slot to add a booking at that time, drag an open booking to move it (long press on phones; the
// move is confirmed first, since the driver is notified), swipe or use the arrow keys to change period. Data covers [from, to]; going outside reloads from the server.
export default function BizCalendar({ events, hours, today, nowMin, date: d0, view: v0, n: n0, from, to, canAdd }: {
  events: CalEvent[]; hours: Hours; today: string; nowMin: number; date: string; view: View | ""; n: number; from: string; to: string; canAdd: boolean;
}) {
  const router = useRouter();
  const [view, setView] = useState<View>(v0 || "week");
  const [date, setDate] = useState(d0);
  const [open, setOpen] = useState<CalEvent | null>(null);
  const [n, setN] = useState(NS.includes(n0) ? n0 : 3); // days shown by the «N μέρες» view, chosen by the user
  const [drag, setDrag] = useState<Drag | null>(null);
  const [move, setMove] = useState<(Drag & { ev: CalEvent }) | null>(null);
  const [moved, setMoved] = useState<Record<string, { day: string; s: number; e: number }>>({});
  const [moveErr, setMoveErr] = useState("");
  const [saving, startSave] = useTransition();
  const P = useRef<{ ev: CalEvent & { s: number; e: number }; x: number; y: number; off: number; on: boolean; timer?: number } | null>(null);
  const noClick = useRef(false);
  const dragNow = useRef<Drag | null>(null);
  const setD = (d: Drag | null) => { dragNow.current = d; setDrag(d); };
  const swipe = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => setMoved({}), [events]); // fresh data from the server replaces the optimistic moves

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
  const step = (k: number) => {
    if (view === "month") { const [y, m] = date.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1 + k, 1)); go(t.toISOString().slice(0, 10)); }
    else go(addDays(date, k * (view === "day" ? 1 : view === "n" ? n : 7)));
  };
  const stepRef = useRef(step); stepRef.current = step;
  // Arrow keys change the period (not while typing in a field or a dialog is open).
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (open || move || (e.target as HTMLElement).closest("input,select,textarea")) return;
      if (e.key === "ArrowLeft") stepRef.current(-1); else if (e.key === "ArrowRight") stepRef.current(1);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [open, move]);

  const byDay = useMemo(() => {
    const m: Record<string, (CalEvent & { s: number; e: number })[]> = {};
    for (const ev of events) {
      const s = athens(ev.starts_at), e = athens(ev.ends_at), o = moved[ev.id];
      if (o) { (m[o.day] ??= []).push({ ...ev, s: o.s, e: o.e }); continue; }
      (m[s.ymd] ??= []).push({ ...ev, s: s.min, e: e.ymd === s.ymd ? Math.max(e.min, s.min + 15) : 24 * 60 });
    }
    for (const k in m) m[k].sort((x, y) => x.s - y.s || y.e - x.e);
    return m;
  }, [events, moved]);

  // Visible hours: the widest opening hours of the week, widened to fit any booking shown, 1 hour of margin.
  const [h0, h1] = useMemo(() => {
    let lo = 24 * 60, hi = 0;
    for (let d = 0; d < 7; d++) for (const [s, e] of dayRanges(hours, d)) { lo = Math.min(lo, hmMin(s)); hi = Math.max(hi, hmMin(e)); }
    if (lo >= hi) { lo = 8 * 60; hi = 20 * 60; }
    for (const d of days) for (const ev of byDay[d] ?? []) { lo = Math.min(lo, ev.s); hi = Math.max(hi, ev.e); }
    return [Math.max(0, Math.floor(lo / 60) - 1), Math.min(24, Math.ceil(hi / 60) + 1)];
  }, [hours, days, byDay]);

  // ---- drag & drop ----
  const movable = (ev: CalEvent) => (ev.status === "requested" || ev.status === "approved") && ev.starts_at > new Date().toISOString();
  const windows: TimeWindow[] = hours.booking_mode === "windows" ? hours.booking_windows ?? [] : [];
  function place(x: number, y: number): Drag | null {
    const p = P.current; if (!p) return null;
    const col = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-day]");
    if (!col) return dragNow.current;
    const day = col.dataset.day!, top = col.getBoundingClientRect().top;
    let dur = p.ev.e - p.ev.s, s = h0 * 60 + ((y - top) / HOUR) * 60 - p.off;
    if (windows.length) {
      const w = windows.reduce((a, b) => (Math.abs(hmMin(b.start) - s) < Math.abs(hmMin(a.start) - s) ? b : a));
      s = hmMin(w.start); dur = hmMin(w.end) - s;
    } else s = Math.min(Math.max(Math.round(s / 15) * 15, h0 * 60), h1 * 60 - dur);
    const ok = dayRanges(hours, dow(day)).some(([a, b]) => s >= hmMin(a) && s + dur <= hmMin(b))
      && !(hours.closed_dates ?? []).includes(day) && (day > today || (day === today && s > nowMin));
    return { id: p.ev.id, day, s, dur, ok };
  }
  function down(e: React.PointerEvent, ev: CalEvent & { s: number; e: number }) {
    if (!movable(ev) || e.button > 0) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    P.current = { ev, x: e.clientX, y: e.clientY, off: ((e.clientY - r.top) / HOUR) * 60, on: false };
    if (e.pointerType !== "mouse") P.current.timer = window.setTimeout(() => {
      const p = P.current; if (!p) return; p.on = true; navigator.vibrate?.(15); setD(place(p.x, p.y));
    }, 380);
  }
  useEffect(() => {
    const mv = (e: PointerEvent) => {
      const p = P.current; if (!p) return;
      if (!p.on) {
        const far = Math.hypot(e.clientX - p.x, e.clientY - p.y);
        if (e.pointerType === "mouse" && far > 5) p.on = true;
        else { if (far > 8) { clearTimeout(p.timer); P.current = null; } return; }
      }
      setD(place(e.clientX, e.clientY));
    };
    const up = () => {
      const p = P.current; P.current = null; if (!p) return; clearTimeout(p.timer);
      if (!p.on) return;
      noClick.current = true; setTimeout(() => (noClick.current = false), 50);
      const d = dragNow.current; setD(null);
      if (d && d.ok && (d.day !== athens(p.ev.starts_at).ymd || d.s !== p.ev.s)) { setMove({ ...d, ev: p.ev }); setMoveErr(""); }
    };
    const tm = (e: TouchEvent) => { if (P.current?.on) e.preventDefault(); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    document.addEventListener("touchmove", tm, { passive: false });
    return () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); document.removeEventListener("touchmove", tm); };
  });
  function saveMove() {
    if (!move) return;
    const m = move;
    startSave(async () => {
      const r = await moveBooking(m.id, m.day, minText(m.s));
      if (r.error) { setMoveErr(r.error); return; }
      setMoved((o) => ({ ...o, [m.id]: { day: m.day, s: m.s, e: m.s + m.dur } }));
      setMove(null); router.refresh();
    });
  }
  // Swipe left/right on the calendar changes the period (phones).
  const swipeStart = (e: React.TouchEvent) => { swipe.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; };
  const swipeEnd = (e: React.TouchEvent) => {
    const s0 = swipe.current; swipe.current = null; if (!s0 || P.current?.on || drag) return;
    const dx = e.changedTouches[0].clientX - s0.x, dy = e.changedTouches[0].clientY - s0.y;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
  };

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
          <button type="button" className="cal-arr" aria-label="Προηγούμενο" title="Προηγούμενο (←)" onClick={() => step(-1)}><Icon n="back" s={24} /></button>
          <button type="button" className="cal-today" onClick={() => go(today)} disabled={days.includes(today) && view !== "month"}>Σήμερα</button>
          <button type="button" className="cal-arr cal-fwd" aria-label="Επόμενο" title="Επόμενο (→)" onClick={() => step(1)}><Icon n="back" s={24} /></button>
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
        <div className="cal-month" onTouchStart={swipeStart} onTouchEnd={swipeEnd}>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d} className="cal-mh">{WD[d]}</div>)}
          {days.map((d) => {
            const evs = byDay[d] ?? [];
            return (
              <div key={d} className={`cal-mc${d.slice(5, 7) !== date.slice(5, 7) ? " out" : ""}${d === today ? " today" : ""}`}>
                <button type="button" className="cal-mn" onClick={() => { setDate(d); setView("day"); }} aria-label={`Μέρα ${dnum(d)}`}>{dnum(d)}</button>
                {evs.slice(0, 3).map((ev) => (
                  <button key={ev.id} type="button" className={`cal-chip st-${ev.ready_at && ev.status === "approved" ? "ready" : ev.status}`} onClick={() => setOpen(ev)}>
                    <span>{minText(ev.s)}</span> {ev.cust}
                  </button>
                ))}
                {evs.length > 3 ? <button type="button" className="cal-more" onClick={() => { setDate(d); setView("day"); }}>+{evs.length - 3} ακόμα</button> : null}
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`cal-grid${drag ? " dragging" : ""}`} style={{ ["--cols" as string]: days.length }} onTouchStart={swipeStart} onTouchEnd={swipeEnd}>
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
                <div key={d} data-day={d} className={`cal-col${d === today ? " today" : ""}`}>
                  {Array.from({ length: (h1 - h0) * 2 }, (_, i) => {
                    const m = h0 * 60 + i * 30, t = minText(m);
                    const openNow = ranges.some(([s, e]) => m >= hmMin(s) && m < hmMin(e));
                    const past = d < today || (d === today && m + 30 <= nowMin);
                    return canAdd && openNow && !past
                      ? <Link key={i} href={addHref(d, t)} scroll={false} className="cal-slot" style={{ top: i * HOUR / 2 }} aria-label={`Νέο ραντεβού ${dnum(d)}/${d.slice(5, 7)} ${t}`} />
                      : <span key={i} className={`cal-slot${openNow ? "" : " closed"}`} style={{ top: i * HOUR / 2 }} />;
                  })}
                  {placed.map(({ ev, lane, of }) => (
                    <button key={ev.id} type="button" className={`cal-ev st-${ev.ready_at && ev.status === "approved" ? "ready" : ev.status}${movable(ev) ? " mv" : ""}${drag?.id === ev.id || move?.id === ev.id ? " moving" : ""}`}
                      onPointerDown={(e) => down(e, ev)} onClick={() => { if (!noClick.current) setOpen(ev); }} onContextMenu={(e) => movable(ev) && e.preventDefault()}
                      style={{ top: ((ev.s - h0 * 60) / 60) * HOUR + 1, height: Math.max(((ev.e - ev.s) / 60) * HOUR - 2, 22), left: `calc(${(lane / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 4px)` }}>
                      <b>{ev.cust}</b><span>{ev.slot_label || `${minText(ev.s)}–${minText(ev.e)}`} · {ev.title}</span>
                    </button>
                  ))}
                  {[drag, move].map((g, gi) => g && g.day === d ? (
                    <div key={gi} className={`cal-ev cal-ghost st-${(move && gi === 1 ? move.ev : events.find((x) => x.id === g.id))?.status}${g.ok ? "" : " bad"}`} aria-hidden
                      style={{ top: ((g.s - h0 * 60) / 60) * HOUR + 1, height: Math.max((g.dur / 60) * HOUR - 2, 22), left: 2, right: 2 }}>
                      <b>{minText(g.s)}–{minText(g.s + g.dur)}</b>{g.ok ? null : <span>Εκτός ωραρίου</span>}
                    </div>
                  ) : null)}
                  {d === today && nowMin >= h0 * 60 && nowMin <= h1 * 60 ? <i className="cal-now" style={{ top: ((nowMin - h0 * 60) / 60) * HOUR }} /> : null}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <p className="cal-legend">
        {(["requested", "approved", "completed", "no_show"] as const).map((s) => <span key={s}><i className={`st-${s}`} /> {STATUS[s].label}</span>)}<span><i className="st-ready" /> Έτοιμο για παραλαβή</span>
        {canAdd ? <span className="meta">Πάτα σε κενή ώρα για νέο ραντεβού.</span> : null}
        {view !== "month" ? <span className="meta">Σύρε ένα ραντεβού για να αλλάξεις ώρα (στο κινητό κράτα το πατημένο).</span> : null}
      </p>

      {move ? (
        <div className="cal-move" role="dialog" aria-live="polite" aria-label="Αλλαγή ώρας">
          <p className="cal-move-t"><b>Αλλαγή ώρας ραντεβού;</b></p>
          <p><b>{move.ev.cust}</b> · {move.ev.title}<br />
            <s>{(() => { const a = athens(move.ev.starts_at); return `${WD[dow(a.ymd)]} ${dnum(a.ymd)}/${a.ymd.slice(5, 7)} ${minText(a.min)}`; })()}</s> → <b>{WD[dow(move.day)]} {dnum(move.day)}/{move.day.slice(5, 7)} {minText(move.s)}</b></p>
          <small>Ο πελάτης θα ειδοποιηθεί για τη νέα ώρα.</small>
          {moveErr ? <p className="cal-err" role="alert">{moveErr}</p> : null}
          <div className="row">
            <button type="button" className="btn sm ok" onClick={saveMove} disabled={saving}><Icon n="check" s={16} /> {saving ? "Αποθήκευση…" : "Αλλαγή ώρας"}</button>
            <button type="button" className="btn no sm" onClick={() => setMove(null)} disabled={saving}>Κράτα την παλιά ώρα</button>
          </div>
        </div>
      ) : null}

      {open ? (
        <div className="modal cal-pop" role="dialog" aria-modal="true" aria-labelledby="cal-pop-h">
          <button type="button" className="modal-bg" aria-label="Κλείσιμο" onClick={() => setOpen(null)} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="cal-pop-h">{open.title}</h2><button type="button" className="ibtn dark" aria-label="Κλείσιμο" onClick={() => setOpen(null)}><Icon n="x" /></button></div>
            <span className={`bk-st ${statusOf(open).tone}`}>{statusOf(open).label}</span>
            <ul className="cal-facts">
              <li><Icon n="clock" s={17} /> {(() => { const s = athens(open.starts_at), e = athens(open.ends_at); return `${WD[dow(s.ymd)]} ${dnum(s.ymd)}/${s.ymd.slice(5, 7)} · ${open.slot_label ? `${open.slot_label} ` : ""}${minText(s.min)}–${minText(e.min)}`; })()}</li>
              <li><Icon n="user" s={17} /> {open.custHref ? <Link href={open.custHref}>{open.cust}</Link> : open.cust}{open.guest ? <span className="tag-inv">χωρίς λογαριασμό</span> : null}</li>
              {open.car ? <li><Icon n="car" s={17} /> {open.car}</li> : null}
              {open.address ? <li><Icon n="pin" s={17} /> <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(open.address)}`} target="_blank" rel="noopener">{open.address}</a></li> : null}
              {open.note ? <li><Icon n="note" s={17} /> «{open.note}»</li> : null}
            </ul>
            {open.status === "requested" ? <div className="bkc-main">{act(open, "approved", <><Icon n="check" s={20} /> Αποδοχή</>, "btn ok")}</div> : null}
            {open.status === "approved" ? <div className="bkc-main"><Link className="btn ok" href={`/epixeirisi/rantevou?katastasi=imerologio&vw=${view}${q}&d=${date}&oloklirosi=${open.id}`} scroll={false}><Icon n="check" s={20} /> Ολοκλήρωση</Link></div> : null}
            <div className="bkc-more">
              {open.custHref ? <Link className="btn ghost sm" href={open.custHref}><Icon n="user" s={16} /> Πελάτης</Link> : null}
              {open.phone && open.status !== "completed" ? <a className="btn ghost sm" href={`tel:${open.phone}`}><Icon n="phone" s={16} /> Κλήση</a> : null}
              {open.status === "requested" ? act(open, "cancelled", <><Icon n="x" s={16} /> Απόρριψη</>, "btn ghost sm bkc-x") : null}
              {canReady(open) ? act(open, "ready", <><Icon n="key" s={16} /> Έτοιμο για παραλαβή</>, "btn ghost sm bkc-r") : null}
              {open.status === "approved" && !open.ready_at ? (open.ends_at < new Date().toISOString() ? act(open, "no_show", <><Icon n="alert" s={16} /> Δεν ήρθε</>, "btn ghost sm bkc-w") : act(open, "cancelled", <><Icon n="x" s={16} /> Ακύρωση</>, "btn no sm")) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
