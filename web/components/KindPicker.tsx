"use client";

import { useRef, useState } from "react";
import Icon from "@/components/Icon";
import { JOB_ICON } from "@/lib/cars";

// Lower case, no accents, final sigma = sigma: «ελαστικα» finds «Αλλαγή ελαστικών».
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ς/g, "σ");

/** A job kind picker with search, in place of a long <select>: a button with the icon and label; tap → a bottom
 *  sheet with a search field and the kinds with their icons. Sends `name` as a hidden input. */
export default function KindPicker({ id, name, kinds, value, onChange }: {
  id?: string; name: string; kinds: [string, string][]; value: string; onChange: (k: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const inp = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const cur = kinds.find(([k]) => k === value);
  const words = norm(q).split(/\s+/).filter(Boolean);
  const list = kinds.filter(([, l]) => words.every((w) => norm(l).includes(w)));
  const open = () => { setQ(""); ref.current?.showModal(); setTimeout(() => inp.current?.focus(), 50); };
  const pick = (k: string) => { onChange(k); ref.current?.close(); };
  return (
    <>
      <input type="hidden" name={name} value={value} />
      <button type="button" id={id} className="kp-btn" onClick={open} aria-haspopup="dialog">
        <span className="kp-ic"><Icon n={JOB_ICON[value] ?? "tag"} s={18} /></span><span>{cur?.[1] ?? "Διάλεξε εργασία"}</span><Icon n="chevron" s={18} />
      </button>
      <dialog ref={ref} className="kp-sheet" aria-label="Εργασία" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className="kp-in">
          <header className="kp-hd">
            <div><h3>Εργασία</h3></div>
            <button type="button" className="kp-x" onClick={() => ref.current?.close()} aria-label="Κλείσιμο"><Icon n="x" s={20} /></button>
          </header>
          <label className="kp-search"><Icon n="search" s={18} />
            <input ref={inp} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Αναζήτηση, π.χ. λάδια, φίλτρο" aria-label="Αναζήτηση εργασίας"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (list[0]) pick(list[0][0]); } }} /></label>
          <ul className="kp-list">
            {list.map(([k, l]) => (
              <li key={k}><button type="button" className={k === value ? "on" : ""} onClick={() => pick(k)}>
                <span className="kp-ic"><Icon n={JOB_ICON[k] ?? "tag"} s={18} /></span><span>{l}</span>{k === value && <Icon n="check" s={18} />}
              </button></li>
            ))}
            {!list.length && <li className="kp-none">Δεν βρέθηκε. Διάλεξε «Άλλη εργασία» και γράψε τι έγινε στην περιγραφή.</li>}
          </ul>
        </div>
      </dialog>
    </>
  );
}
