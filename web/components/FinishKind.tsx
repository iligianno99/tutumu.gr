"use client";
import { useState } from "react";
import DateInput from "@/components/DateInput";
import DueChoice from "@/components/DueChoice";
import { KTEO_MONTHS, dueChanges } from "@/components/JobForm";
import { addMonths, fmtDate, type Due } from "@/lib/cars";

// Business completing a booking: job kind and date; for KTEO also when the next one is due (12 or 24 months).
// `dues` = the customer's current due dates when they have an account and a car (null otherwise): then the business
// sees each date the job changes and can untick it (DueChoice).
export default function FinishKind({ kinds, kind: k0, day, max, dues = null }: { kinds: [string, string][]; kind: string; day: string; max: string; dues?: Pick<Due, "kind" | "due_on">[] | null }) {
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
          {!dues && doneOn && <p className="due-prev">ΚΤΕΟ: ο πελάτης θα έχει νέα λήξη <b>{fmtDate(addMonths(doneOn, m))}</b> και θα του το θυμίσουμε.</p>}
        </>
      )}
      {dues ? <DueChoice key={kind} changes={dueChanges(kind, doneOn, dues, m)} whose="στο αυτοκίνητο του πελάτη" />
        : kind === "service" && <DueChoice key={kind} changes={dueChanges(kind, doneOn, [], m)} packOnly />}
    </>
  );
}
