"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";

// «Στείλε την πρόσκληση»: a bottom sheet with one-tap WhatsApp / Viber / SMS (ready message + link) and copy.
// Opens by itself right after a business records a customer without an account (`auto`), so inviting takes one tap.
export default function InviteSheet({ first, text, link, phone, email, auto = false }: { first: string; text: string; link: string; phone: string; email: string; auto?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (auto) ref.current?.showModal(); }, [auto]);
  const t = encodeURIComponent(text);
  const n = phone.replace(/\D/g, "").slice(-10);
  const wa = n.length === 10 ? `30${n}` : "";
  const close = () => ref.current?.close();
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* nothing to do */ } };
  return (
    <>
      <button type="button" className="btn yel full" onClick={() => ref.current?.showModal()}><Icon n="share" s={18} /> Στείλε την πρόσκληση</button>
      <dialog ref={ref} className="d-sheet inv-sheet" aria-label="Στείλε την πρόσκληση" onClick={(e) => { if (e.target === ref.current) close(); }}>
        <div className="ds-in" style={{ ["--st" as string]: "var(--y)" }}>
          <header className="ds-h">
            <span className="d-ic"><Icon n="share" s={22} /></span>
            <div><h3>Στείλε την πρόσκληση</h3><p>Για {first}: ανοίγει με έτοιμο μήνυμα, πατάς αποστολή.</p></div>
            <button type="button" className="ds-x" onClick={close} aria-label="Κλείσιμο"><Icon n="x" s={20} /></button>
          </header>
          <div className="inv-btns">
            <a className="inv-b b-whatsapp" href={`https://wa.me/${wa}?text=${t}`} target="_blank" rel="noreferrer"><Icon n="whatsapp" s={24} /><span>WhatsApp</span></a>
            <a className="inv-b b-viber" href={`viber://forward?text=${t}`}><Icon n="viber" s={24} /><span>Viber</span></a>
            <a className="inv-b b-sms" href={phone ? `sms:${phone}?&body=${t}` : `sms:?&body=${t}`}><Icon n="chat" s={24} /><span>SMS</span></a>
            <button type="button" className="inv-b b-copy" onClick={copy}><Icon n={copied ? "check" : "link"} s={24} /><span>{copied ? "Αντιγράφηκε" : "Αντιγραφή"}</span></button>
          </div>
          <p className="meta inv-prev">«{text.replace(link, "").trim()}» <span className="inv-url">{link.replace(/^https?:\/\//, "")}</span></p>
          {email && <p className="meta"><Icon n="mail" s={14} /> Στέλνουμε και email στο {email}.</p>}
          <p className="meta">Μόλις τη δεχτεί, το αυτοκίνητο και οι εργασίες μπαίνουν στο γκαράζ του και παίρνει υπενθυμίσεις για τις λήξεις.</p>
          <button type="button" className="btn ghost full" onClick={close}>Αργότερα</button>
        </div>
      </dialog>
    </>
  );
}
