"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { BRANDS } from "@/lib/cars";
import Icon from "@/components/Icon";

// Greek-friendly match: ignores case and accents (Citroën ↔ citroen).
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const POPULAR = BRANDS.slice(0, 8);
const ALL = [...BRANDS].sort((a, b) => a.localeCompare(b));

// Dropdown with search for the car brand. Accepts a brand that is not on the list too.
export default function BrandSelect({ value, onChange, name, id = "brand" }: { value: string; onChange?: (v: string) => void; name?: string; id?: string }) {
  const [v, setV] = useState(value);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null), search = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null);

  const items = useMemo(() => {
    const n = norm(q);
    if (!n) return [...POPULAR.map((b) => ({ b, pop: true })), ...ALL.filter((b) => !POPULAR.includes(b)).map((b) => ({ b, pop: false }))];
    const hits = ALL.filter((b) => norm(b).includes(n)).sort((a, b) => +!norm(a).startsWith(n) - +!norm(b).startsWith(n));
    return hits.map((b) => ({ b, pop: false }));
  }, [q]);
  const custom = q.trim() && !ALL.some((b) => norm(b) === norm(q)) ? q.trim() : "";
  const count = items.length + (custom ? 1 : 0);

  const pick = (b: string) => { setV(b); onChange?.(b); setOpen(false); setQ(""); };
  useEffect(() => { if (open) { setHi(0); search.current?.focus({ preventScroll: true }); box.current?.querySelector(".bsel-pop")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }, [open]);
  useEffect(() => { setHi(0); }, [q]);
  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-i="${hi}"]`)?.scrollIntoView({ block: "nearest" }); }, [hi]);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, [open]);

  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, count - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (hi < items.length) pick(items[hi].b); else if (custom) pick(custom); }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
  };

  return (
    <div className={"bsel" + (open ? " open" : "")} ref={box}>
      {name && <input type="hidden" name={name} value={v} />}
      {/* Keeps the browser's "required" check: the form will not submit without a brand. */}
      <input className="bsel-req" tabIndex={-1} data-err="Διάλεξε τη μάρκα του αυτοκινήτου." value={v} onChange={() => {}} required aria-hidden="true" onFocus={() => setOpen(true)} />
      <button type="button" id={id} className="bsel-btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {v ? <b>{v}</b> : <span>Διάλεξε μάρκα</span>}<Icon n="chevron" s={18} />
      </button>
      {open && (
        <div className="bsel-pop">
          <div className="bsel-s"><Icon n="search" s={18} />
            <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={key} placeholder="Αναζήτηση μάρκας" aria-label="Αναζήτηση μάρκας"
              role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={`${id}-o${hi}`} autoComplete="off" /></div>
          <ul ref={list} id={`${id}-list`} role="listbox">
            {items.map(({ b, pop }, i) => (
              <li key={b} id={`${id}-o${i}`} data-i={i} role="option" aria-selected={b === v} className={(i === hi ? "hi " : "") + (b === v ? "on" : "")}
                onMouseEnter={() => setHi(i)} onClick={() => pick(b)}>
                {!q && i === 0 && <small>Δημοφιλείς</small>}{!q && !pop && items[i - 1]?.pop && <small>Όλες</small>}
                <span>{b}{b === v && <Icon n="check" s={16} />}</span>
              </li>
            ))}
            {custom && <li id={`${id}-o${items.length}`} data-i={items.length} role="option" aria-selected={false} className={hi === items.length ? "hi" : ""}
              onMouseEnter={() => setHi(items.length)} onClick={() => pick(custom)}><span>Χρήση «{custom}»</span></li>}
            {!count && <li className="bsel-none">Γράψε τη μάρκα</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
