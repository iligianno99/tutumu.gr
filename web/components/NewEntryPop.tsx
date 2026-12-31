"use client";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import NewEntry from "@/components/NewEntry";
import { newEntryData } from "@/app/(app)/epixeirisi/newEntryData";

type D = NonNullable<Awaited<ReturnType<typeof newEntryData>>>;

/** «Νέα καταχώριση» as a popup on the page you are on: opens at once, loads only the form's data (owner 31/12/2026). */
export default function NewEntryPop({ className = "btn sm" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [d, setD] = useState<D | null | undefined>(undefined);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    if (d === undefined) newEntryData().then(setD).catch(() => setD(null));
    return () => window.removeEventListener("keydown", k);
  }, [open, d]);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}><Icon n="plus" s={18} /> <span>Νέα καταχώριση</span></button>
      {open && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="nep-h">
          <button type="button" className="modal-bg" aria-label="Κλείσιμο" onClick={() => setOpen(false)} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="nep-h">Νέα καταχώριση</h2><button type="button" className="ibtn dark" aria-label="Κλείσιμο" onClick={() => setOpen(false)}><Icon n="x" /></button></div>
            <p className="meta">Ραντεβού ή εργασία που έγινε, στο αυτοκίνητο ενός πελάτη.</p>
            {d === undefined ? <p className="meta nep-load"><span className="spin" aria-hidden /> Φορτώνει…</p>
              : d === null ? <p className="meta">Δεν φόρτωσε. Δοκίμασε ξανά.</p>
              : <NewEntry hours={d.hours} services={d.services} kinds={d.kinds} busy={d.busy} now={d.now} />}
          </div>
        </div>
      )}
    </>
  );
}
