"use client";

import { useEffect, useRef, useState } from "react";
import Icon, { type IconName } from "@/components/Icon";

export type IconOpt = { v: string; l: string; i: IconName; n?: number; tone?: string };

/** A filter dropdown whose options carry an icon (a native <select> cannot show one). Sends its value as a hidden field `name` with the form. */
export default function IconSelect({ name, value, opts, icon }: { name: string; value: string; opts: IconOpt[]; icon: IconName }) {
  const [cur, setCur] = useState(value);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { setCur(value); }, [value]); // a link that clears filters keeps this component mounted
  const sel = opts.find((o) => o.v === cur) ?? opts[0];

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  function pick(v: string) { setCur(v); setOpen(false); }
  function key(e: React.KeyboardEvent) {
    if (e.key === "Escape") { setOpen(false); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { setOpen(true); setHi(Math.max(0, opts.indexOf(sel))); return; }
      setHi((h) => (h + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length);
    }
    if ((e.key === "Enter" || e.key === " ") && open) { e.preventDefault(); pick(opts[hi].v); }
  }

  return (
    <div className="isel" ref={box}>
      <input type="hidden" name={name} value={cur} />
      <button type="button" className={`isel-b${cur ? " set" : ""}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => { setOpen(!open); setHi(Math.max(0, opts.indexOf(sel))); }} onKeyDown={key}>
        <Icon n={cur ? sel.i : icon} s={16} /><span>{sel.l}</span>{sel.n !== undefined && cur ? <small>{sel.n}</small> : null}<Icon n="chevron" s={14} />
      </button>
      {open ? (
        <ul className="isel-l" role="listbox">
          {opts.map((o, ix) => (
            <li key={o.v} role="option" aria-selected={o.v === cur} className={`${o.tone ? `t-${o.tone}` : ""}${ix === hi ? " hi" : ""}${o.v === cur ? " on" : ""}`} onPointerEnter={() => setHi(ix)} onClick={() => pick(o.v)}>
              <span className="isel-ic"><Icon n={o.i} s={15} /></span><span>{o.l}</span>{o.n !== undefined ? <small>{o.n}</small> : null}
              {o.v === cur ? <Icon n="check" s={15} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
