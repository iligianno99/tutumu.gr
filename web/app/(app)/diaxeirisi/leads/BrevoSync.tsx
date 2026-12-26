"use client";
import { useRef, useState } from "react";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { brevoCampaigns, syncBrevo } from "./actions";

// Brevo badge: a green circle with a «b», shown wherever the sync is named.
const BrevoMark = ({ s = 18 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden="true" className="bs-mark"><circle cx="12" cy="12" r="12" fill="#0b996e" /><text x="12" y="17" textAnchor="middle" fontSize="15" fontWeight="800" fontFamily="Arial, sans-serif" fill="#fff">b</text></svg>
);

type Camp = { id: number; name: string; sentDate?: string };
// Only sent campaigns are listed; names written while they were drafts keep «(draft)»/«(πρόχειρο)», so hide it.
const clean = (n: string) => n.replace(/\s*[([](draft|πρόχειρο|προσχέδιο)[)\]]\s*/gi, " ").trim();
const day = (s?: string) => (s ? new Date(s).toLocaleDateString("el-GR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Athens" }) : "");

// «Συγχρονισμός Brevo»: pick which sent campaign to read (newest first), then run the sync for that one.
export default function BrevoSync() {
  const ref = useRef<HTMLDialogElement>(null);
  const [camps, setCamps] = useState<Camp[] | null>(null);
  const [err, setErr] = useState<string>();
  const open = () => {
    ref.current?.showModal();
    if (!camps) brevoCampaigns().then((r) => { setCamps(r.campaigns); setErr(r.error); }).catch(() => setErr("Το Brevo δεν απάντησε."));
  };
  return (
    <>
      <button type="button" className="btn ghost sm" onClick={open} title="Διάλεξε καμπάνια: όσοι άνοιξαν γίνονται Κανονικό, όσοι πάτησαν το link Ζεστό"><BrevoMark /> <span className="ld-long">Συγχρονισμός </span>Brevo</button>
      <dialog ref={ref} className="lm-dlg" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className="lm-in">
          <div className="lm-h"><b><BrevoMark s={20} /> Συγχρονισμός Brevo</b><button type="button" className="lm-x" aria-label="Κλείσιμο" onClick={() => ref.current?.close()}><Icon n="x" s={18} /></button></div>
          <p className="meta">Διάλεξε καμπάνια. Για τα leads που πήραν email: όσοι την άνοιξαν γίνονται «Κανονικό», όσοι πάτησαν το link «Ζεστό» (ποτέ προς τα κάτω). Απεγγραφές → «Χωρίς επαφή».</p>
          {err ? <p className="err" role="alert">{err}</p> : null}
          {!camps && !err ? <p className="meta">Φόρτωση καμπανιών…</p> : null}
          {camps?.length ? (
            <form action={syncBrevo}><Pending />
              <ul className="lm-list bs-list">{camps.map((c, i) => (
                <li key={c.id}><label className="bs-opt"><input type="radio" name="campaign" value={c.id} defaultChecked={i === 0} /> <span><b>{clean(c.name)}</b><small className="meta">Στάλθηκε {day(c.sentDate)}{i === 0 ? " · πιο πρόσφατη" : ""}</small></span></label></li>
              ))}</ul>
              <button className="btn full" style={{ marginTop: 12 }}><BrevoMark /> Συγχρονισμός</button>
            </form>
          ) : camps && !err ? <p className="meta">Δεν υπάρχει σταλμένη καμπάνια.</p> : null}
        </div>
      </dialog>
    </>
  );
}
