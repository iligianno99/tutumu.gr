"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { fmtDate } from "@/lib/cars";
import type { dueChanges } from "@/components/JobForm";

// The due dates a job will change, each with a tick (on by default). Unticked kinds are sent as repeated
// `keep_due` fields, and advance_due_dates() leaves those dates alone. Used by drivers and businesses.
export default function DueChoice({ changes, initialKeep = [], whose = "στο αυτοκίνητο" }: {
  changes: ReturnType<typeof dueChanges>; initialKeep?: string[]; whose?: string;
}) {
  const [keep, setKeep] = useState<string[]>(initialKeep);
  return (
    <div className="due-prev" aria-live="polite">
      {changes.length ? <>
        <p className="due-prev-h"><Icon n="cal" s={16} /> <span><b>Αλλάζουν ημερομηνίες {whose}</b><small>Βγάλε το τικ από όποια δεν θέλεις να αλλάξει.</small></span></p>
        {changes.map((c) => c.keep ? (
          <p key={c.kind} className="due-keep"><span><b>{c.label}:</b> μένει {fmtDate(c.cur!)} (είναι πιο μετά από {fmtDate(c.next)})</span></p>
        ) : (
          <label key={c.kind} className={`check due-opt${keep.includes(c.kind) ? " off" : ""}`}>
            <input type="checkbox" checked={!keep.includes(c.kind)} onChange={(e) => setKeep(e.target.checked ? keep.filter((k) => k !== c.kind) : [...keep, c.kind])} />
            <span><b>{c.label}</b><span className="dl">{c.cur ? <>από {fmtDate(c.cur)} σε <b>{fmtDate(c.next)}</b></> : <>νέα λήξη <b>{fmtDate(c.next)}</b></>}</span>
              <small>{keep.includes(c.kind) ? (c.cur ? `Δεν αλλάζει: μένει ${fmtDate(c.cur)}.` : "Δεν μπαίνει ημερομηνία.") : "Θα αλλάξει."}</small></span>
          </label>
        ))}
        {keep.filter((k) => changes.some((c) => c.kind === k && !c.keep)).map((k) => <input key={k} type="hidden" name="keep_due" value={k} />)}
      </> : <p className="meta">Αυτή η εργασία δεν αλλάζει καμία ημερομηνία.</p>}
    </div>
  );
}
