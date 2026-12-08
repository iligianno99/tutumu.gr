"use client";
import { useState } from "react";
import DateInput from "@/components/DateInput";
import Icon from "@/components/Icon";
import { fmtDate, today } from "@/lib/cars";

// Days the business is closed (holidays, August). Sent as hidden `closed` inputs.
export default function ClosedDates({ initial }: { initial: string[] }) {
  const [list, setList] = useState(initial.filter((d) => d >= today()).sort());
  const [pick, setPick] = useState("");
  const add = () => { if (pick && !list.includes(pick)) setList([...list, pick].sort()); setPick(""); };
  return (
    <div className="closed">
      {list.map((d) => <input key={d} type="hidden" name="closed" value={d} />)}
      <div className="row">
        <DateInput value={pick} onChange={setPick} min={today()} aria-label="Μέρα που θα είσαι κλειστά" />
        <button type="button" className="btn ghost sm" onClick={add} disabled={!pick}><Icon n="plus" s={16} /> Πρόσθεσε</button>
      </div>
      {list.length > 0 ? (
        <ul className="closed-l">{list.map((d) => (
          <li key={d}>{fmtDate(d)}<button type="button" onClick={() => setList(list.filter((x) => x !== d))} aria-label={`Αφαίρεση ${fmtDate(d)}`}><Icon n="x" s={14} /></button></li>
        ))}</ul>
      ) : <p className="meta">Καμία μέρα. Πρόσθεσε αργίες ή άδειες, για να μην κλείνουν ραντεβού οι οδηγοί εκείνες τις μέρες.</p>}
    </div>
  );
}
