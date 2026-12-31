"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/Icon";
import { checkMessage, sendMessage, type MsgCheck } from "@/app/(app)/epixeirisi/messageActions";

type Promo = { id: string; title: string; valid_until: string };

/**
 * «Στείλε μήνυμα» from a dashboard customer card (owner 31/12/2026): an editable ready text, an optional offer,
 * and who gets it. Those who don't are shown only as counts with the reason, never by name.
 */
export default function BizMsgPop({ owners, invites, total, ready, label, text, promos }: {
  owners: string[]; invites: number; total: number; ready: number; label: string; text: string; promos: Promo[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [chk, setChk] = useState<MsgCheck | null | undefined>(undefined);
  const [body, setBody] = useState(text);
  const [promo, setPromo] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [toast, setToast] = useState<{ t: string; k: number } | null>(null);
  useEffect(() => {
    if (!open) return;
    setChk(undefined); setErr("");
    checkMessage(owners).then(setChk).catch(() => setChk(null));
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, owners]);
  const n = chk?.ok.length ?? 0;
  const send = async () => {
    if (!chk || !n) return;
    setBusy(true); setErr("");
    const r = await sendMessage(chk.ok, body, promo || null).catch(() => ({ ok: false, msg: "Δεν στάλθηκε. Δοκίμασε ξανά." }));
    setBusy(false);
    if (!r.ok) { setErr(r.msg); return; }
    setOpen(false); setToast({ t: r.msg, k: Date.now() }); router.refresh();
  };
  const fmt = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  return (
    <>
      <button type="button" className="btn sm bm-go" disabled={!ready} onClick={() => setOpen(true)}><Icon n="mail" s={16} /> Στείλε μήνυμα{ready ? ` (${ready})` : ""}</button>
      {toast && <p key={toast.k} className="toast-msg" role="status">{toast.t}</p>}
      {open && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="bm-h">
          <button type="button" className="modal-bg" aria-label="Κλείσιμο" onClick={() => setOpen(false)} />
          <div className="modal-c bm">
            <div className="modal-h"><h2 id="bm-h">Μήνυμα σε {label}</h2><button type="button" className="ibtn dark" aria-label="Κλείσιμο" onClick={() => setOpen(false)}><Icon n="x" /></button></div>
            <p className="meta">Πηγαίνει σαν ειδοποίηση στην εφαρμογή και email, με κουμπί «Κλείσε ραντεβού» στη σελίδα σου.</p>
            <label className="bm-l" htmlFor="bm-t">Κείμενο <small className="meta">(μπορείς να το αλλάξεις)</small></label>
            <textarea id="bm-t" rows={4} maxLength={600} value={body} onChange={(e) => setBody(e.target.value)} />
            <p className="meta bm-tip">Το {"{όνομα}"} και το {"{αυτοκίνητο}"} συμπληρώνονται για τον καθένα.</p>
            {promos.length > 0 && <>
              <label className="bm-l" htmlFor="bm-p">Προσφορά <small className="meta">(προαιρετικά)</small></label>
              <select id="bm-p" value={promo} onChange={(e) => setPromo(e.target.value)}>
                <option value="">Χωρίς προσφορά</option>
                {promos.map((p) => <option key={p.id} value={p.id}>{p.title} (έως {fmt(p.valid_until)})</option>)}
              </select>
            </>}
            <div className="bm-who">
              {chk === undefined ? <p className="meta nep-load"><span className="spin" aria-hidden /> Ελέγχω ποιοι μπορούν να το πάρουν…</p>
                : chk === null ? <p className="meta">Δεν έγινε ο έλεγχος. Δοκίμασε ξανά.</p> : <>
                  <p className={n ? "bm-ok" : "bm-no"}><Icon n={n ? "check" : "x"} s={16} /> {n ? <>Θα το {n === 1 ? "πάρει" : "πάρουν"} <b>{n}</b> από τους {total}</> : `Κανένας από τους ${total} δεν μπορεί να το πάρει τώρα`}</p>
                  {chk.no_optin > 0 && <p className="bm-no"><Icon n="x" s={14} /> {chk.no_optin} δεν {chk.no_optin === 1 ? "δέχεται" : "δέχονται"} μηνύματα από επιχειρήσεις</p>}
                  {chk.recent > 0 && <p className="bm-no"><Icon n="x" s={14} /> {chk.recent} {chk.recent === 1 ? "πήρε" : "πήραν"} ήδη μήνυμα από σένα αυτή την εβδομάδα</p>}
                  {invites > 0 && <p className="bm-no"><Icon n="x" s={14} /> {invites} δεν {invites === 1 ? "έχει" : "έχουν"} λογαριασμό στο Tutumu. <Link href="/epixeirisi/pelates?f=prosklisi">Κάλεσέ {invites === 1 ? "τον" : "τους"}</Link></p>}
                </>}
            </div>
            <p className="meta">Κάθε πελάτης παίρνει το πολύ 1 μήνυμα την εβδομάδα από σένα.</p>
            {err && <p className="err" role="alert">{err}</p>}
            <div className="bm-act">
              <button type="button" className="btn ok" disabled={!n || busy || body.trim().length < 10} onClick={send}>{busy ? <span className="spin" aria-hidden /> : <Icon n="mail" s={16} />} {n ? `Αποστολή σε ${n}` : "Αποστολή"}</button>
              <button type="button" className="btn no" onClick={() => setOpen(false)}>Το κρατάω για μετά</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
