"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";

// Date field in Greek order: types and shows ΗΗ/ΜΜ/ΕΕΕΕ (or ΜΜ/ΕΕΕΕ with month), with a Greek calendar.
// The value it hands over (onChange, hidden input) stays YYYY-MM-DD or YYYY-MM, like a native date input.
const MON = ["Ιανουάριος", "Φεβρουάριος", "Μάρτιος", "Απρίλιος", "Μάιος", "Ιούνιος", "Ιούλιος", "Αύγουστος", "Σεπτέμβριος", "Οκτώβριος", "Νοέμβριος", "Δεκέμβριος"];
const MON_S = ["Ιαν", "Φεβ", "Μαρ", "Απρ", "Μάι", "Ιουν", "Ιουλ", "Αυγ", "Σεπ", "Οκτ", "Νοε", "Δεκ"];
const DOW = ["Δε", "Τρ", "Τε", "Πε", "Πα", "Σα", "Κυ"];
const p2 = (n: number) => String(n).padStart(2, "0");
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(new Date());

const toText = (iso: string, month: boolean) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return month ? `${m}/${y}` : `${d}/${m}/${y}`;
};
// Typed text → ISO, or "" if incomplete or not a real date.
const toIso = (t: string, month: boolean) => {
  const n = t.split("/").map(Number);
  if (month) { const [m, y] = n; return t.length === 7 && m >= 1 && m <= 12 && y >= 1900 ? `${y}-${p2(m)}` : ""; }
  const [d, m, y] = n;
  return t.length === 10 && m >= 1 && m <= 12 && y >= 1900 && d >= 1 && d <= daysIn(y, m) ? `${y}-${p2(m)}-${p2(d)}` : "";
};
// Adds the slashes while typing: 1203 → 12/03.
const mask = (raw: string, month: boolean) => {
  const g = raw.replace(/\D/g, "").slice(0, month ? 6 : 8);
  return month ? (g.length > 2 ? `${g.slice(0, 2)}/${g.slice(2)}` : g)
    : [g.slice(0, 2), g.slice(2, 4), g.slice(4)].filter(Boolean).join("/");
};

type Props = {
  value?: string; defaultValue?: string; onChange?: (iso: string) => void; name?: string; id?: string;
  min?: string; max?: string; required?: boolean; month?: boolean; className?: string; "aria-label"?: string;
};

export default function DateInput({ value, defaultValue = "", onChange, name, id, min, max, required, month = false, className = "", ...rest }: Props) {
  const [iso, setIso] = useState(value ?? defaultValue);
  const [text, setText] = useState(toText(value ?? defaultValue, month));
  const [open, setOpen] = useState(false);
  const start = (value ?? defaultValue) || (max && max < todayIso().slice(0, month ? 7 : 10) ? max : todayIso());
  const [view, setView] = useState({ y: +start.slice(0, 4), m: +start.slice(5, 7) });
  const box = useRef<HTMLDivElement>(null), inp = useRef<HTMLInputElement>(null);

  useEffect(() => { if (value !== undefined && value !== iso) { setIso(value); setText(toText(value, month)); } }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  // Browser validation message in Greek when the date is incomplete or out of range.
  useEffect(() => {
    const el = inp.current; if (!el) return;
    const fmt = (d: string) => toText(d, month);
    const msg = text && !iso ? `Γράψε ${month ? "μήνα και έτος (ΜΜ/ΕΕΕΕ)" : "την ημερομηνία ως ΗΗ/ΜΜ/ΕΕΕΕ"}.`
      : iso && min && iso < min ? `Από ${fmt(min)} και μετά.` : iso && max && iso > max ? `Έως ${fmt(max)}.` : "";
    el.setCustomValidity(msg);
  }, [text, iso, min, max, month]);

  useEffect(() => {
    if (!open) return;
    box.current?.querySelector(".dsel-pop")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", off); document.removeEventListener("keydown", esc); };
  }, [open]);

  const set = (next: string) => { setIso(next); onChange?.(next); };
  const pick = (next: string) => { set(next); setText(toText(next, month)); setOpen(false); };
  const openCal = () => { if (iso) setView({ y: +iso.slice(0, 4), m: +iso.slice(5, 7) }); setOpen((o) => !o); };
  const off = (d: string) => (!!min && d < min) || (!!max && d > max);
  const step = (n: number) => setView(({ y, m }) => month ? { y: y + n, m } : { y: m + n > 12 ? y + 1 : m + n < 1 ? y - 1 : y, m: ((m + n + 11) % 12) + 1 });
  const tIso = todayIso();
  const lead = (new Date(Date.UTC(view.y, view.m - 1, 1)).getUTCDay() + 6) % 7;

  return (
    <div className={"dsel " + className} ref={box}>
      {name && <input type="hidden" name={name} value={iso} />}
      <input ref={inp} id={id} className="dsel-in" inputMode="numeric" autoComplete="off" placeholder={month ? "ΜΜ/ΕΕΕΕ" : "ΗΗ/ΜΜ/ΕΕΕΕ"}
        value={text} required={required} aria-label={rest["aria-label"]}
        onChange={(e) => { const t = mask(e.target.value, month); setText(t); set(toIso(t, month)); }} />
      <button type="button" className="dsel-cal" onClick={openCal} aria-label="Ημερολόγιο" aria-expanded={open}><Icon n="cal" s={20} /></button>
      {open && (
        <div className="dsel-pop" role="dialog" aria-label="Επιλογή ημερομηνίας">
          <div className="dsel-h">
            <button type="button" onClick={() => step(-1)} aria-label="Προηγούμενο"><Icon n="back" s={18} /></button>
            <b>{month ? view.y : `${MON[view.m - 1]} ${view.y}`}</b>
            <button type="button" onClick={() => step(1)} aria-label="Επόμενο"><Icon n="chevron" s={18} /></button>
          </div>
          {month ? (
            <div className="dsel-g m">{MON_S.map((s, i) => {
              const v = `${view.y}-${p2(i + 1)}`;
              return <button type="button" key={s} disabled={off(v)} className={(v === iso ? "on " : "") + (v === tIso.slice(0, 7) ? "now" : "")} onClick={() => pick(v)}>{s}</button>;
            })}</div>
          ) : (
            <div className="dsel-g">
              {DOW.map((d) => <span key={d}>{d}</span>)}
              {Array.from({ length: lead }, (_, i) => <i key={"e" + i} />)}
              {Array.from({ length: daysIn(view.y, view.m) }, (_, i) => {
                const v = `${view.y}-${p2(view.m)}-${p2(i + 1)}`;
                return <button type="button" key={v} disabled={off(v)} className={(v === iso ? "on " : "") + (v === tIso ? "now" : "")} onClick={() => pick(v)}>{i + 1}</button>;
              })}
              {/* Always six weeks, so every month has the same height and the buttons stay put. */}
              {Array.from({ length: 42 - lead - daysIn(view.y, view.m) }, (_, i) => <i key={"t" + i} />)}
            </div>
          )}
          <div className="dsel-f">
            <button type="button" onClick={() => { set(""); setText(""); setOpen(false); }}>Καθαρισμός</button>
            <button type="button" className="dsel-close" onClick={() => setOpen(false)}>Κλείσιμο</button>
            <button type="button" disabled={off(month ? tIso.slice(0, 7) : tIso)} onClick={() => pick(month ? tIso.slice(0, 7) : tIso)}>{month ? "Αυτός ο μήνας" : "Σήμερα"}</button>
          </div>
        </div>
      )}
    </div>
  );
}
