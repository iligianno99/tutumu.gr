"use client";
import { useId, useState } from "react";
import Icon from "@/components/Icon";
import { AREA_PATTERN } from "@/lib/biz";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

// Free text, with the areas other businesses already use as suggestions (accents and case ignored).
// Picking one keeps the directory tidy: one «Χαλάνδρι», not «Χαλανδρι» and «χαλάνδρι».
export default function AreaInput({ areas, defaultValue = "", id = "area" }: { areas: string[]; defaultValue?: string; id?: string }) {
  const [v, setV] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const lid = useId();
  const q = norm(v);
  const list = (q ? areas.filter((a) => norm(a).includes(q) && norm(a) !== q).sort((a, b) => Number(norm(b).startsWith(q)) - Number(norm(a).startsWith(q))) : areas).slice(0, 6);
  const show = open && list.length > 0;
  const pick = (a: string) => { setV(a); setOpen(false); setHi(-1); };
  return (
    <div className="area-in">
      <input id={id} name="area" value={v} required maxLength={60} pattern={AREA_PATTERN} data-err="Γράψε μόνο το όνομα της περιοχής, π.χ. Χαλάνδρι" placeholder="π.χ. Χαλάνδρι" autoComplete="off"
        role="combobox" aria-expanded={show} aria-controls={lid} aria-autocomplete="list"
        aria-activedescendant={show && hi >= 0 ? `${lid}-${hi}` : undefined}
        onChange={(e) => { setV(e.target.value); setOpen(true); setHi(-1); }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(list.length - 1, h + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(-1, h - 1)); }
          else if (e.key === "Enter" && hi >= 0) { e.preventDefault(); pick(list[hi]); }
          else if (e.key === "Escape") setOpen(false);
        }} />
      {show && (
        <ul id={lid} role="listbox" className="area-list">
          {list.map((a, i) => (
            <li key={a} id={`${lid}-${i}`} role="option" aria-selected={i === hi} className={i === hi ? "on" : undefined}
              onMouseDown={(e) => { e.preventDefault(); pick(a); }}><Icon n="pin" s={15} /> {a}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
