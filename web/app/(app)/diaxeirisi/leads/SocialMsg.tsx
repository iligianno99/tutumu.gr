"use client";

import { useState } from "react";
import Icon, { type IconName } from "@/components/Icon";

type Item = { k: string; label: string; icon: IconName; url: string; known: boolean };

// Facebook, Instagram, TikTok and Viber cannot take a prefilled message from a link: copy the pitch, then open the chat
// (or a search for the business when its profile is not saved yet).
export default function SocialMsg({ items, text, iconOnly = false, pill = false, pillLabel = "Μήνυμα" }: { items: Item[]; text: string; iconOnly?: boolean; pill?: boolean; pillLabel?: string }) {
  const [msg, setMsg] = useState("");
  async function go(it: Item) {
    let copied = false;
    try { await navigator.clipboard.writeText(text); copied = true; } catch { /* clipboard blocked: open anyway */ }
    window.open(it.url, "_blank", "noopener");
    setMsg(copied ? `Το μήνυμα αντιγράφηκε: κάνε επικόλληση στο ${it.label}.` : "");
  }
  return (
    <>
      {items.map((it) => (
        pill ? <button key={it.k} type="button" className={`pd-cb b-${it.k}`} onClick={() => go(it)} title={`Αντιγράφει το μήνυμα και ανοίγει τη συνομιλία στο ${it.label}`}><Icon n={it.icon} s={16} /> {pillLabel}</button> :
        iconOnly ? <button key={it.k} type="button" className={`pd-ib b-${it.k}`} onClick={() => go(it)} aria-label={`Μήνυμα στο ${it.label}`} title={`Αντιγράφει το μήνυμα και ανοίγει τη συνομιλία στο ${it.label}`}><Icon n={it.icon} s={17} /></button> :
        <button key={it.k} type="button" className="btn ghost sm ld-social" onClick={() => go(it)}
          title={it.known ? `Αντιγράφει το μήνυμα και ανοίγει τη συνομιλία στο ${it.label}` : `Δεν έχει αποθηκευτεί προφίλ: αντιγράφει το μήνυμα και ψάχνει την επιχείρηση στο ${it.label}`}>
          <Icon n={it.icon} s={18} /> {it.label}{it.known ? null : <span className="ld-find"> (αναζήτηση)</span>}
        </button>
      ))}
      {msg ? <p className="ld-copied" role="status"><Icon n="check" s={14} /> {msg}</p> : null}
    </>
  );
}
