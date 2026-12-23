"use client";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/Icon";
import SourceIcon from "@/components/SourceIcon";
import { BIZ_PITCH, CHANNELS, MESSAGES, bizText, cleanCamp, utmLink } from "@/lib/outreach";

type G = { slug: string; title: string; desc: string };

// Ready messages: pick a message and where it goes; the text comes with the right UTM link, ready to copy.
export default function Outreach({ guides }: { guides: G[] }) {
  const [mk, setMk] = useState(MESSAGES[0].k);
  const [ck, setCk] = useState(CHANNELS[0].k);
  const [gs, setGs] = useState(guides[0]?.slug ?? "");
  const [bt, setBt] = useState(BIZ_PITCH[0].k);
  const m = MESSAGES.find((x) => x.k === mk)!, c = CHANNELS.find((x) => x.k === ck)!, g = guides.find((x) => x.slug === gs);
  const [one, setOne] = useState(c.one);
  const [camp, setCamp] = useState(m.camp(c, g?.slug, bt));
  const [text, setText] = useState("");
  const [copied, setCopied] = useState("");
  useEffect(() => { setOne(c.one); }, [c]);
  useEffect(() => { setCamp(m.camp(c, g?.slug, bt)); }, [m, c, g, bt]);

  const path = m.page === "guide" ? `/chrisima/${g?.slug ?? ""}` : m.page;
  const link = useMemo(() => utmLink(path, c, camp), [path, c, camp]);
  useEffect(() => {
    setText((m.biz ? bizText(bt, one) : one ? m.one : m.many).replace("{link}", link).replace("{τίτλος}", g?.title ?? "").replace("{περιγραφή}", g?.desc ?? ""));
  }, [m, one, link, g, bt]);

  async function copy(what: string, v: string) {
    try { await navigator.clipboard.writeText(v); setCopied(what); setTimeout(() => setCopied(""), 2000); } catch { /* select by hand */ }
  }

  return (
    <div className="otr">
      <p className="meta">Διάλεξε μήνυμα και πού θα το στείλεις. Το link παίρνει μόνο του τα σωστά UTM, ώστε να φαίνεται στα Στατιστικά → «Από πού ήρθαν».</p>
      <h2 className="otr-h">1. Μήνυμα</h2>
      <div className="otr-chips">
        {MESSAGES.map((x) => (
          <button key={x.k} type="button" className={x.k === mk ? "on" : undefined} aria-pressed={x.k === mk} onClick={() => setMk(x.k)}>
            <b>{x.title}</b><small>{x.who}</small>
          </button>
        ))}
      </div>
      {m.page === "guide" ? (
        <label className="otr-f">Οδηγός
          <select value={gs} onChange={(e) => setGs(e.target.value)}>{guides.map((x) => <option key={x.slug} value={x.slug}>{x.title}</option>)}</select>
        </label>
      ) : null}
      {m.biz ? (<>
        <p className="otr-sub">Τύπος επιχείρησης</p>
        <div className="otr-chips ch" role="group" aria-label="Τύπος επιχείρησης">
          {BIZ_PITCH.map((x) => (
            <button key={x.k} type="button" className={x.k === bt ? "on" : undefined} aria-pressed={x.k === bt} onClick={() => setBt(x.k)}>{x.label}</button>
          ))}
        </div>
      </>) : null}

      <h2 className="otr-h">2. Πού θα το στείλεις</h2>
      <div className="otr-chips ch">
        {CHANNELS.map((x) => (
          <button key={x.k} type="button" className={x.k === ck ? "on" : undefined} aria-pressed={x.k === ck} onClick={() => setCk(x.k)}>
            <SourceIcon source={x.source} channel={x.medium === "email" ? "email" : undefined} s={16} /> {x.label}
          </button>
        ))}
      </div>
      <div className="otr-row">
        <div className="otr-seg" role="group" aria-label="Σε ποιον μιλάς">
          <button type="button" className={!one ? "on" : undefined} aria-pressed={!one} onClick={() => setOne(false)}>Σε πολλούς (εσείς)</button>
          <button type="button" className={one ? "on" : undefined} aria-pressed={one} onClick={() => setOne(true)}>Σε έναν (εσύ)</button>
        </div>
        <label className="otr-f sm">Καμπάνια
          <input value={camp} onChange={(e) => setCamp(e.target.value)} onBlur={() => setCamp(cleanCamp(camp) || c.camp)} spellCheck={false} />
        </label>
      </div>
      <p className="meta otr-tip">Για να μετράς κάθε group χωριστά, πρόσθεσε κάτι στην καμπάνια, π.χ. <code>{m.camp(c, g?.slug, bt)}-golf</code>.</p>

      <h2 className="otr-h">3. Αντιγραφή</h2>
      <textarea className="otr-text" value={text} onChange={(e) => setText(e.target.value)} rows={9} aria-label="Κείμενο" />
      <div className="row otr-act">
        <button type="button" className="btn ok" onClick={() => copy("text", text)}><Icon n={copied === "text" ? "check" : "note"} s={18} /> {copied === "text" ? "Αντιγράφηκε" : "Αντιγραφή κειμένου"}</button>
        <button type="button" className="btn ghost" onClick={() => copy("link", link)}><Icon n={copied === "link" ? "check" : "link"} s={18} /> {copied === "link" ? "Αντιγράφηκε" : "Μόνο το link"}</button>
      </div>
      <p className="meta otr-link"><code>{link}</code></p>
      <p className="meta">Αλλαγές στο κείμενο εδώ ισχύουν μόνο για αυτή την αντιγραφή. Μόνιμες αλλαγές στα κείμενα: ζήτησέ τες από τον Claude (<code>lib/outreach.ts</code>).</p>
    </div>
  );
}
