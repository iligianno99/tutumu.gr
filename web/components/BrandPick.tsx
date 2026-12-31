"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/Icon";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Brand filter with logos: a searchable list in place of a plain <select> (owner 31/12/2026). Badges are rendered on the server. */
export default function BrandPick({ name, value, all, options }: { name: string; value: string; all: string; options: { v: string; l: string; badge: ReactNode }[] }) {
  const [v, setV] = useState(value);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [open]);
  const cur = options.find((o) => o.v === v);
  const list = q ? options.filter((o) => norm(o.l).includes(norm(q))) : options;
  const pick = (nv: string) => {
    setV(nv); setOpen(false); setQ("");
    if (inp.current) { inp.current.value = nv; inp.current.form?.requestSubmit(); }
  };
  return (
    <div className="bpk" ref={box}>
      <input type="hidden" name={name} value={v} ref={inp} />
      <button type="button" className="bpk-b" aria-haspopup="listbox" aria-expanded={open} aria-label="Μάρκα" onClick={() => setOpen((o) => !o)}>
        {cur ? <>{cur.badge}<span>{cur.l}</span></> : <span>{all}</span>}<Icon n="chevron" s={16} />
      </button>
      {open && (
        <div className="bpk-pop">
          <input className="bpk-q" autoFocus placeholder="Γράψε μάρκα…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Αναζήτηση μάρκας" />
          <ul role="listbox">
            {!q && <li role="option" aria-selected={!v} className={!v ? "on" : undefined} onClick={() => pick("")}><span className="bpk-all"><Icon n="car" s={16} /></span>{all}</li>}
            {list.map((o) => <li key={o.v} role="option" aria-selected={o.v === v} className={o.v === v ? "on" : undefined} onClick={() => pick(o.v)}>{o.badge}{o.l}</li>)}
            {!list.length && <li className="bpk-none">Δεν βρέθηκε μάρκα</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
