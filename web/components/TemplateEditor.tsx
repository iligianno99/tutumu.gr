"use client";
import { useRef, useState, useTransition } from "react";
import { emailHtml, emailSubject, fill, footerOf, unknownVars, type Tpl } from "@/lib/emailTemplates";
import { sendTest } from "@/app/(app)/diaxeirisi/minimata/actions";

type F = "subject" | "body" | "button";

// Editor of one automatic email: fields, variable chips that insert at the cursor, live preview with example values.
export default function TemplateEditor({ t, site }: { t: Tpl; site: string }) {
  const [v, setV] = useState<Record<F, string>>({ subject: t.subject, body: t.body, button: t.button });
  const [email, setEmail] = useState(t.email);
  const [emoji, setEmoji] = useState(t.emoji);
  const [focus, setFocus] = useState<F>("body");
  const [test, setTest] = useState<{ ok: boolean; msg: string } | null>(null);
  const [busy, start] = useTransition();
  const refs = { subject: useRef<HTMLInputElement>(null), body: useRef<HTMLTextAreaElement>(null), button: useRef<HTMLInputElement>(null) };
  const sample = t.sample ?? {};

  const insert = (k: string) => {
    const el = refs[focus].current;
    const tok = `{${k}}`, cur = v[focus];
    const a = el?.selectionStart ?? cur.length, b = el?.selectionEnd ?? cur.length;
    setV({ ...v, [focus]: cur.slice(0, a) + tok + cur.slice(b) });
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(a + tok.length, a + tok.length); });
  };
  const bad = unknownVars(`${v.subject} ${v.body} ${v.button}`, t.vars);
  const html = emailHtml({ subject: fill(v.subject, sample), body: fill(v.body, sample), button: fill(v.button, sample), href: site, site, footer: footerOf(t, sample) });

  return (
    <div className="tpl-ed">
      <div className="panel tpl-form">
        <div className="tpl-sub">
          <div><label htmlFor="tpl-e">Emoji</label><input id="tpl-e" name="emoji" value={emoji} maxLength={8} onChange={(e) => setEmoji(e.target.value.trim())} aria-describedby="tpl-eh" /></div>
          <div><label htmlFor="tpl-s">Θέμα</label>
        <input id="tpl-s" ref={refs.subject} name="subject" value={v.subject} required maxLength={200} onFocus={() => setFocus("subject")} onChange={(e) => setV({ ...v, subject: e.target.value })} /></div>
        </div>
        <p className="tpl-vh" id="tpl-eh">Το emoji μπαίνει μπροστά στο θέμα μόνο στο email. Στο τέλος μπαίνει αυτόματα « - tutumu.gr».</p>
        <label htmlFor="tpl-b">Κείμενο</label>
        <textarea id="tpl-b" ref={refs.body} name="body" value={v.body} required maxLength={3000} rows={6} onFocus={() => setFocus("body")} onChange={(e) => setV({ ...v, body: e.target.value })} />
        <label htmlFor="tpl-k">Κουμπί</label>
        <input id="tpl-k" ref={refs.button} name="button" value={v.button} maxLength={40} placeholder="Άνοιξε το Tutumu" onFocus={() => setFocus("button")} onChange={(e) => setV({ ...v, button: e.target.value })} />
        {t.vars.length > 0 && (
          <>
            <p className="tpl-vh">Πεδία: πάτα για να μπει στο σημείο του κέρσορα (στο «{focus === "subject" ? "Θέμα" : focus === "body" ? "Κείμενο" : "Κουμπί"}»). Αν ένα πεδίο είναι κενό, φεύγει μόνο του.</p>
            <div className="tpl-vars">{t.vars.map((k) => <button type="button" key={k} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(k)} title={`π.χ. ${sample[k] ?? ""}`}>{`{${k}}`}</button>)}</div>
          </>
        )}
        {bad.length > 0 && <p className="err" role="alert">Άγνωστα πεδία: {bad.map((b) => `{${b}}`).join(", ")}. Διόρθωσέ τα ή διάλεξε από τη λίστα.</p>}
        <label className="tpl-sw"><input type="checkbox" name="email" checked={email} onChange={(e) => setEmail(e.target.checked)} /><span>Στέλνεται και με email{t.audience !== "customer" && <small>Αλλιώς μόνο ειδοποίηση στην εφαρμογή.</small>}</span></label>
        {!email && t.audience === "customer" && <p className="meta">Χωρίς email δεν στέλνεται τίποτα: αυτοί οι πελάτες δεν έχουν λογαριασμό.</p>}
        <div className="row" style={{ marginTop: 14, flexWrap: "wrap" }}>
          <button className="btn" disabled={bad.length > 0}>Αποθήκευση</button>
          <button type="button" className="btn ghost" disabled={busy || bad.length > 0} onClick={() => start(async () => {
            setTest(null);
            const r = await sendTest(t.key, emoji, v.subject, v.body, v.button);
            setTest(r.ok ? { ok: true, msg: `Στάλθηκε δοκιμή στο ${r.to}.` } : { ok: false, msg: `Δεν στάλθηκε: ${r.error}` });
          })}>{busy ? "Στέλνεται…" : "Στείλε μου δοκιμή"}</button>
        </div>
        {test && <p className={test.ok ? "ok" : "err"} role="status">{test.msg}</p>}
      </div>
      <div className="tpl-prev">
        <p className="tpl-vh">Προεπισκόπηση με παράδειγμα</p>
        {email && <p className="tpl-subj"><small>Θέμα email</small>{emailSubject(fill(v.subject, sample), emoji)}</p>}
        {t.audience !== "customer" && <div className="tpl-note"><b>Ειδοποίηση εφαρμογής</b><span>{fill(v.subject, sample)}</span><small>{fill(v.body, sample)}</small></div>}
        {email && <iframe title="Προεπισκόπηση email" className="tpl-frame" srcDoc={`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#f4f3fa">${html}</body>`} />}
      </div>
    </div>
  );
}
