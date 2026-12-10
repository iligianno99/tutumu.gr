"use client";
import { useMemo, useState } from "react";
import { BRANDS } from "@/lib/cars";
import Icon from "@/components/Icon";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const POPULAR = BRANDS.slice(0, 8);

// Which car brands an offer is for: all brands (sends nothing) or a list (one hidden `name` input per brand).
export default function BrandPicker({ name, defaultValue = [] }: { name: string; defaultValue?: string[] }) {
  const [all, setAll] = useState(defaultValue.length === 0);
  const [sel, setSel] = useState<string[]>(defaultValue);
  const [q, setQ] = useState("");
  const hits = useMemo(() => {
    const n = norm(q);
    const pool = n ? BRANDS.filter((b) => norm(b).includes(n)) : POPULAR;
    return pool.filter((b) => !sel.includes(b)).slice(0, 8);
  }, [q, sel]);
  const add = (b: string) => { setSel((s) => (s.includes(b) ? s : [...s, b])); setQ(""); };
  return (
    <div className="bpk">
      <input type="hidden" name="specific" value={all ? "0" : "1"} />
      <div className="seg" role="radiogroup" aria-label="Για ποιες μάρκες">
        <button type="button" role="radio" aria-checked={all} className={all ? "on" : undefined} onClick={() => setAll(true)}>Όλες οι μάρκες</button>
        <button type="button" role="radio" aria-checked={!all} className={!all ? "on" : undefined} onClick={() => setAll(false)}>Συγκεκριμένες μάρκες</button>
      </div>
      {!all && (
        <>
          {sel.length > 0 && <ul className="bpk-sel">{sel.map((b) => (
            <li key={b}><input type="hidden" name={name} value={b} />{b}<button type="button" onClick={() => setSel((s) => s.filter((x) => x !== b))} aria-label={`Αφαίρεση ${b}`}><Icon n="x" s={14} /></button></li>
          ))}</ul>}
          <input className="bpk-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ψάξε μάρκα, π.χ. Toyota" aria-label="Ψάξε μάρκα"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (hits[0]) add(hits[0]); } }} />
          <div className="bpk-hits">{hits.map((b) => <button type="button" key={b} className="chip" onClick={() => add(b)}><Icon n="plus" s={14} /> {b}</button>)}</div>
          {sel.length === 0 && <p className="meta bpk-n">Διάλεξε τουλάχιστον μία μάρκα.</p>}
        </>
      )}
    </div>
  );
}
