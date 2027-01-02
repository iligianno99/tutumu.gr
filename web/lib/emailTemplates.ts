// Editable texts of the automatic emails (table email_templates, filled in the database by tpl_fill()).
// fill(), emailSubject() and emailHtml() mirror tpl_fill(), email_subject() and email_html(): keep them in step.
export type Tpl = {
  key: string; audience: "driver" | "business" | "admin" | "customer"; position: number; label: string; about: string;
  subject: string; body: string; button: string; emoji: string; vars: string[]; sample: Record<string, string>; email: boolean;
  def_subject: string; def_body: string; def_button: string; def_emoji: string; updated_at: string | null;
  sms: string; def_sms: string;
};
export const TPL_COLS = "key, audience, position, label, about, subject, body, button, emoji, vars, sample, email, def_subject, def_body, def_button, def_emoji, updated_at, sms, def_sms";
export const AUDIENCES: [Tpl["audience"], string, string][] = [
  ["driver", "Προς οδηγούς", "Στο email του οδηγού και στις ειδοποιήσεις της εφαρμογής."],
  ["business", "Προς επιχειρήσεις", "Στο email της επιχείρησης και στις ειδοποιήσεις της εφαρμογής."],
  ["admin", "Προς εσένα (διαχείριση)", "Στο email ειδοποιήσεων διαχειριστή."],
  ["customer", "Προς πελάτες χωρίς λογαριασμό", "Μόνο email, χωρίς ειδοποίηση στην εφαρμογή."],
];

// SMS: the database adds « tutumu.gr/s/xxxxxxx» (20 characters) after the text. Greek needs Unicode:
// 70 characters for one SMS, 67 per part when longer; Brevo charges per part.
export const SMS_LINK = 20;
export const smsParts = (text: string) => { const n = [...text].length + SMS_LINK; return n <= 70 ? 1 : Math.ceil(n / 67); };

export function fill(t: string, v: Record<string, string>) {
  let s = t ?? "";
  for (const [k, x] of Object.entries(v)) s = s.split(`{${k}}`).join(x ?? "");
  return s.replace(/«\s*»/g, "").replace(/( · )( · )+/g, " · ").replace(/^\s*·\s*|\s*·\s*$/g, "")
    .replace(/\s*·\s*([.,])/g, "$1").replace(/:\s*$/, "").replace(/ +!/g, "!").replace(/  +/g, " ").trim();
}
// Placeholders in a text that the template does not know (typos such as {επιχειρηση}).
export const unknownVars = (t: string, vars: string[]) => [...new Set([...t.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]))].filter((k) => !vars.includes(k));

// The one HTML escape for emails (also used by lib/mail.ts): text and attribute values, quotes included.
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const emailSubject = (s: string, emoji = "") => (emoji ? `${emoji} ` : "") + (/tutumu\.gr\s*$/i.test(s) ? s : `${s} - tutumu.gr`);
// Gmail on iPhone/Android in dark mode turns white button text dark. Its app puts <u></u> before our <body class="body">,
// so only there the two blend-mode wrappers apply and keep the text white (Rémi Parmentier's fix). Owner 02/01/2027.
export const GMAIL_DARK_CSS = "u + .body .gmail-screen{background:#000;mix-blend-mode:screen}u + .body .gmail-difference{background:#000;mix-blend-mode:difference}";
export const btnText = (html: string) => `<span class="gmail-screen"><span class="gmail-difference">${html}</span></span>`;
/** A whole email document around a fragment (head style for the Gmail fix); a full document is left alone. */
export const emailDoc = (html: string) => /^\s*<!doctype/i.test(html) ? html
  : `<!DOCTYPE html><html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${GMAIL_DARK_CSS}</style></head><body class="body" style="margin:0">${html}</body></html>`;
export function emailHtml(o: { subject: string; body: string; button: string; href: string; footer: string; site: string }) {
  return '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#15132b">'
    + '<div style="background:#170a96;background-image:linear-gradient(#170a96,#170a96);border-radius:14px 14px 0 0;padding:16px 20px;text-align:center">'
    + `<img src="${esc(o.site)}/email-logo.png" width="147" height="33" alt="tutumu" style="display:inline-block;border:0;color:#fff;font-weight:800;font-size:20px">`
    + '</div><div style="border:1px solid #e4e2f0;border-top:0;border-radius:0 0 14px 14px;padding:20px;background:#fff">'
    + `<h2 style="margin:0 0 10px;font-size:20px">${esc(o.subject)}</h2>`
    + `<p style="margin:0 0 18px;line-height:1.5;white-space:pre-line">${esc(o.body)}</p>`
    + `<div style="text-align:center"><a href="${esc(o.href)}" style="display:inline-block;background:#170a96;background-image:linear-gradient(#170a96,#170a96);color:#ffffff;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:12px;border:2px solid #ffcc0d">${btnText(esc(o.button || "Άνοιξε το Tutumu"))}</a></div>`
    + `</div><p style="color:#5f5c78;font-size:12px;margin-top:14px;text-align:center">${esc(o.footer)}</p></div>`;
}
export const footerOf = (t: Pick<Tpl, "audience">, v: Record<string, string>) => t.audience === "customer"
  ? `Λαμβάνεις αυτό το email επειδή η ${v["επιχείρηση"] ?? "επιχείρηση"} καταχώρισε το email σου ως πελάτη. Αν δεν σε αφορά, αγνόησέ το: δεν θα λάβεις άλλο.`
  : "Λαμβάνεις αυτό το email επειδή έχεις λογαριασμό στο Tutumu.";
