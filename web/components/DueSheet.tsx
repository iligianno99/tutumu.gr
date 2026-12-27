"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { fmtDate } from "@/lib/cars";
import Icon, { type IconName } from "@/components/Icon";
import DateInput from "@/components/DateInput";
import { saveDueInline, removeDueInline } from "@/app/(app)/garage/actions";

type Props = {
  carId: string; kind: string; label: string; hint: string; last?: string;
  /** Service only: the «Πακέτο service» items (date or none; `soon` = change them at this service). */
  pack?: { kind: string; label: string; icon: IconName; date?: string; soon: boolean }[]; icon: IconName; tone: string;
  dueOn?: string; dateText?: string; chip?: string; extra?: string; points?: number; insuranceNo?: string;
  /** "car": the big tile of the car page; "home": the compact tile of the garage home. */
  variant?: "car" | "home";
};

/** One due-date tile of the car page. Tap → a small window with the details and the edit form; saving shows a spinner,
 *  closes the window, refreshes the page in place (no scroll jump) and shows a short message. */
export default function DueSheet(p: Props) {
  const soon = (p.pack ?? []).filter((x) => x.soon);
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [busy, start] = useTransition();
  const [doing, setDoing] = useState<"save" | "rm" | null>(null);
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState(false); // named confirmation before removing a date
  const [toast, setToast] = useState<{ t: string; k: number } | null>(null);

  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 4200); return () => clearTimeout(id); }, [toast]);

  const open = () => { setErr(""); setAsk(false); ref.current?.showModal(); };
  const close = () => ref.current?.close();
  const done = (t: string) => { close(); setToast({ t, k: Date.now() }); };

  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), due = String(f.get("due_on") ?? "");
    if (!due) { setErr("Διάλεξε ημερομηνία."); return; }
    setErr(""); setDoing("save");
    start(async () => {
      const r = await saveDueInline(p.carId, p.kind, due, f.has("insurance_no") ? String(f.get("insurance_no")) : null);
      if (!r.ok) { setErr(r.error); return; }
      router.refresh();
      done(`${!p.dueOn && p.points ? `+${p.points} πόντοι! ` : ""}${p.label}: αποθηκεύτηκε. Θα σου θυμίσουμε έγκαιρα.`);
    });
  };
  const remove = () => {
    setErr(""); setDoing("rm");
    start(async () => {
      const r = await removeDueInline(p.carId, p.kind);
      if (!r.ok) { setErr(r.error); return; }
      router.refresh();
      done(`${p.label}: η λήξη αφαιρέθηκε.`);
    });
  };

  return (
    <li className={p.tone}>
      {p.variant === "home" ? (
        <button type="button" className="gh-tile" onClick={open} aria-haspopup="dialog">
          <span><Icon n={p.icon} s={15} /> {p.label}</span>
          {p.dueOn ? <><b>{p.dateText}</b><em>{p.chip}</em></> : <b className="gh-miss"><Icon n="plus" s={14} /> Προσθήκη{p.points ? ` +${p.points}` : ""}</b>}
        </button>
      ) : (
        <button type="button" className="d-tile" onClick={open} aria-haspopup="dialog">
          <span className="d-ic"><Icon n={p.icon} s={20} /></span>
          <span className="d-t"><b>{p.label}</b><small>{p.dueOn ? `${p.dateText}${p.extra ?? ""}` : "Δεν έχει μπει"}</small>{soon.length > 0 && <small className="d-pack">+ {soon.map((x) => x.label.toLowerCase()).join(", ")}</small>}</span>
          {p.dueOn ? <em className="d-chip">{p.chip}</em> : <em className="d-add">Προσθήκη{p.points ? ` +${p.points}` : ""}</em>}
        </button>
      )}

      <dialog ref={ref} className="d-sheet" aria-label={p.label} onClick={(e) => { if (e.target === ref.current && !busy) close(); }} onCancel={(e) => { if (busy) e.preventDefault(); }}>
        <div className="ds-in">
          <header className="ds-h">
            <span className="d-ic"><Icon n={p.icon} s={22} /></span>
            <div><h3>{p.label}</h3>{p.dueOn ? <p><b>{p.dateText}</b>{p.extra}</p> : <p>Δεν έχει μπει ημερομηνία</p>}</div>
            <button type="button" className="ds-x" onClick={close} disabled={busy} aria-label="Κλείσιμο"><Icon n="x" s={20} /></button>
          </header>
          {p.dueOn && <p className="ds-chip"><em className="d-chip">{p.chip}</em></p>}
          <ul className="ds-info">
            {p.last && <li><Icon n="tyre" s={16} /> <span>Τελευταία αλλαγή: <b>{p.last}</b></span></li>}
            <li><Icon n="info" s={16} /> {p.hint}</li>
            <li><Icon n="bell" s={16} /> Σου θυμίζουμε 30 μέρες πριν, 7 μέρες πριν και τη μέρα της λήξης. Αν αλλάξεις την ημερομηνία, οι υπενθυμίσεις ακολουθούν τη νέα.</li>
            {p.pack && <li className="ds-pack"><Icon n="wrench" s={16} /> <span><b>Πακέτο service</b><span>{soon.length ? <>Στο επόμενο service άλλαξε και: <b>{soon.map((x) => x.label.toLowerCase()).join(", ")}</b>.</> : "Τίποτα άλλο για το επόμενο service."}</span>
              <ul>{p.pack.map((x) => <li key={x.kind} className={x.soon ? "soon" : ""}><Icon n={x.icon} s={15} /> {x.label}<em>{x.date ?? "—"}</em></li>)}</ul>
              <small>Χωρίς χωριστές ειδοποιήσεις: σου τα θυμίζουμε με το service. Οι ημερομηνίες μπαίνουν όταν τα τσεκάρεις σε ένα service.</small></span></li>}
            {p.kind === "insurance" && p.insuranceNo ? <li><Icon n="shield" s={16} /> Ασφαλιστήριο: {p.insuranceNo}</li> : null}
          </ul>
          <form onSubmit={save} className="ds-form" noValidate={false}>
            {p.kind === "insurance" && <>
              <label htmlFor={`ins-${p.carId}`}>Αριθμός ασφαλιστηρίου και εταιρεία <span className="opt">προαιρετικό</span></label>
              <input id={`ins-${p.carId}`} name="insurance_no" defaultValue={p.insuranceNo} maxLength={60} placeholder="π.χ. 882104, Interamerican" />
            </>}
            <label>{p.dueOn ? "Νέα ημερομηνία λήξης" : "Ημερομηνία λήξης"}</label>
            <DateInput name="due_on" defaultValue={p.dueOn} required aria-label={`Λήξη: ${p.label}`} />
            {err && <p className="ds-err" role="alert">{err}</p>}
            <button className="btn ds-save" disabled={busy}>{busy && doing === "save" ? <><span className="ds-spin" aria-hidden /> Αποθηκεύεται…</> : "Αποθήκευση"}</button>
          </form>
          {p.dueOn && ask && !busy ? (
            <div className="js-ask">
              <p><b>Αφαίρεση λήξης «{p.label}»;</b> Σβήνεται η ημερομηνία {fmtDate(p.dueOn)} και δεν θα σου θυμίσουμε πια αυτή τη λήξη, μέχρι να βάλεις νέα.</p>
              <button type="button" className="btn danger-btn ds-save" onClick={() => { setAsk(false); remove(); }}><Icon n="trash" s={18} /> Αφαίρεση λήξης</button>
              <button type="button" className="btn no ds-save" onClick={() => setAsk(false)}>Την κρατάω</button>
            </div>
          ) : p.dueOn && <button type="button" className="link-btn ds-rm" onClick={() => setAsk(true)} disabled={busy}>{busy && doing === "rm" ? <><span className="ds-spin" aria-hidden /> Αφαιρείται…</> : <><Icon n="trash" s={16} /> Αφαίρεση λήξης</>}</button>}
        </div>
      </dialog>
      {toast && <p key={toast.k} className="toast-msg" role="status">{toast.t}</p>}
    </li>
  );
}
