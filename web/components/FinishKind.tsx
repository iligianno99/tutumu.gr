"use client";
import { useState } from "react";
import DateInput from "@/components/DateInput";
import DueChoice from "@/components/DueChoice";
import KindPicker from "@/components/KindPicker";
import { NextMonths, dueChanges, monthsFor } from "@/components/JobForm";
import { addMonths, dueLabel, fmtDate, type Due } from "@/lib/cars";

// Business completing a booking: job kind and date; for KTEO and insurance also when the next one is due (NEXT_CHOICES).
// `dues` = the customer's current due dates when they have an account and a car (null otherwise): then the business
// sees each date the job changes and can untick it (DueChoice).
export default function FinishKind({ kinds, kind: k0, day, max, dues = null }: { kinds: [string, string][]; kind: string; day: string; max: string; dues?: Pick<Due, "kind" | "due_on">[] | null }) {
  const [kind, setKind] = useState(k0);
  const [doneOn, setDoneOn] = useState(day);
  const [m, setM] = useState<number | null>(null);
  return (
    <>
      <div className="two">
        <div><label htmlFor="kind">Είδος εργασίας</label>
          <KindPicker id="kind" name="kind" kinds={kinds} value={kind} onChange={setKind} /></div>
        <div><label htmlFor="done_on">Ημερομηνία</label><DateInput id="done_on" name="done_on" value={doneOn} onChange={setDoneOn} max={max} required /></div>
      </div>
      <NextMonths kind={kind} value={m} onChange={setM} />
      {!dues && doneOn && (kind === "kteo" || kind === "insurance") && <p className="due-prev">{dueLabel(kind)}: ο πελάτης θα έχει νέα λήξη <b>{fmtDate(addMonths(doneOn, monthsFor(kind, m)))}</b> και θα του το θυμίσουμε.</p>}
      {dues ? <DueChoice key={kind} changes={dueChanges(kind, doneOn, dues, m)} whose="στο αυτοκίνητο του πελάτη" />
        : kind === "service" && <DueChoice key={kind} changes={dueChanges(kind, doneOn, [], m)} packOnly />}
    </>
  );
}
