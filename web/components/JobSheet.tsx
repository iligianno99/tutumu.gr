"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon, { type IconName } from "@/components/Icon";
import { deleteJobInline } from "@/app/(app)/garage/actions";

type Props = {
  carId: string; jobId: string; title: string; kindLabel: string; icon: IconName; meta: string;
  /** The driver's own job: edit and delete. Otherwise (a business's job not yet reviewed): «Δεν την αναγνωρίζω». */
  mine: boolean;
};

/** The «⋯» of a service-book job: a small window like the due dates (bottom sheet on phones), with edit and delete.
 *  Delete asks once more inside the window, shows a spinner, closes, refreshes in place and shows a toast. */
export default function JobSheet(p: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [busy, start] = useTransition();
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  const [toast, setToast] = useState<{ t: string; k: number } | null>(null);

  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 4200); return () => clearTimeout(id); }, [toast]);

  const open = () => { setErr(""); setAsk(false); ref.current?.showModal(); };
  const close = () => ref.current?.close();
  const remove = () => {
    setErr("");
    start(async () => {
      const r = await deleteJobInline(p.carId, p.jobId);
      if (!r.ok) { setErr(r.error); return; }
      close();
      router.refresh();
      setToast({ t: `«${p.title}»: η εργασία διαγράφηκε.`, k: Date.now() });
    });
  };

  return (
    <>
      <button type="button" className="j-menu" onClick={open} aria-haspopup="dialog" aria-label={`Ενέργειες: ${p.title}`}>⋯</button>
      <dialog ref={ref} className="d-sheet j-sheet" aria-label={p.title} onClick={(e) => { if (e.target === ref.current && !busy) close(); }} onCancel={(e) => { if (busy) e.preventDefault(); }}>
        <div className="ds-in">
          <header className="ds-h">
            <span className="d-ic"><Icon n={p.icon} s={22} /></span>
            <div><h3>{p.title}</h3><p>{p.meta}</p></div>
            <button type="button" className="ds-x" onClick={close} disabled={busy} aria-label="Κλείσιμο"><Icon n="x" s={20} /></button>
          </header>
          {p.title !== p.kindLabel && <ul className="ds-info"><li><Icon n="wrench" s={16} /> {p.kindLabel}</li></ul>}
          {p.mine ? (ask ? (
            <div className="js-ask">
              <p><b>Διαγραφή εργασίας «{p.title}»;</b> Σβήνεται από το βιβλίο service μαζί με τις φωτογραφίες της. Οι ημερομηνίες του αυτοκινήτου δεν αλλάζουν.</p>
              {err && <p className="ds-err" role="alert">{err}</p>}
              <button type="button" className="btn danger-btn ds-save" onClick={remove} disabled={busy}>
                {busy ? <><span className="ds-spin" aria-hidden /> Διαγράφεται…</> : <><Icon n="trash" s={18} /> Διαγραφή εργασίας</>}</button>
              <button type="button" className="btn no ds-save" onClick={() => setAsk(false)} disabled={busy}>Την κρατάω</button>
            </div>
          ) : (<>
            <Link className="btn ds-save" href={`/garage/${p.carId}?job=${p.jobId}#job-${p.jobId}`} scroll={false} onClick={close}><Icon n="edit" s={18} /> Επεξεργασία</Link>
            <button type="button" className="link-btn ds-rm" onClick={() => setAsk(true)}><Icon n="trash" s={16} /> Διαγραφή εργασίας</button>
          </>)) : (<>
            <ul className="ds-info"><li><Icon n="info" s={16} /> Την κατέγραψε η επιχείρηση. Αν δεν έγινε στο αυτοκίνητό σου, μπορείς να την αφαιρέσεις.</li></ul>
            <Link className="link-btn ds-rm" href={`/garage/${p.carId}?aporripsi=${p.jobId}#job-${p.jobId}`} scroll={false} onClick={close}><Icon n="x" s={16} /> Δεν την αναγνωρίζω</Link>
          </>)}
        </div>
      </dialog>
      {toast && <p key={toast.k} className="toast-msg" role="status">{toast.t}</p>}
    </>
  );
}
