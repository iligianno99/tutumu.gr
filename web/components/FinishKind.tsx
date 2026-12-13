"use client";
import { useState } from "react";
import DateInput from "@/components/DateInput";
import { KTEO_MONTHS } from "@/components/JobForm";
import { addMonths, fmtDate } from "@/lib/cars";

// Business completing a booking: job kind and date; for KTEO also when the next one is due (12 or 24 months).
export default function FinishKind({ kinds, kind: k0, day, max }: { kinds: [string, string][]; kind: string; day: string; max: string }) {
  const [kind, setKind] = useState(k0);
  const [doneOn, setDoneOn] = useState(day);
  const [m, setM] = useState(24);
  return (
    <>
      <div className="two">
        <div><label htmlFor="kind">Είδος εργασίας</label>
          <select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>{kinds.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label htmlFor="done_on">Ημερομηνία</label><DateInput id="done_on" name="done_on" value={doneOn} onChange={setDoneOn} max={max} required /></div>
      </div>
      {kind === "kteo" && (
        <>
          <fieldset className="kteo-m">
            <legend>Πότε είναι το επόμενο ΚΤΕΟ;</legend>
            {KTEO_MONTHS.map(([n, l]) => <label key={n} className="check"><input type="radio" name="next_months" value={n} checked={m === n} onChange={() => setM(n)} /> <span>{l}</span></label>)}
          </fieldset>
          {doneOn && <p className="due-prev">ΚΤΕΟ: ο πελάτης θα έχει νέα λήξη <b>{fmtDate(addMonths(doneOn, m))}</b> και θα του το θυμίσουμε.</p>}
        </>
      )}
    </>
  );
}
