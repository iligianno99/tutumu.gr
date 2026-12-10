// Editable texts of the automatic emails (table email_templates, filled in the database by tpl_fill()).
// fill() and emailHtml() mirror tpl_fill() and send_email_notifications(): keep them in step.
export type Tpl = {
  key: string; audience: "driver" | "business" | "admin" | "customer"; position: number; label: string; about: string;
  subject: string; body: string; button: string; vars: string[]; sample: Record<string, string>; email: boolean;
  def_subject: string; def_body: string; def_button: string; updated_at: string | null;
};
export const TPL_COLS = "key, audience, position, label, about, subject, body, button, vars, sample, email, def_subject, def_body, def_button, updated_at";
export const AUDIENCES: [Tpl["audience"], string, string][] = [
  ["driver", "Προς οδηγούς", "Στο email του οδηγού και στις ειδοποιήσεις της εφαρμογής."],
  ["business", "Προς επιχειρήσεις", "Στο email της επιχείρησης και στις ειδοποιήσεις της εφαρμογής."],
  ["admin", "Προς εσένα (διαχείριση)", "Στο email ειδοποιήσεων διαχειριστή."],
  ["customer", "Προς πελάτες χωρίς λογαριασμό", "Μόνο email, χωρίς ειδοποίηση στην εφαρμογή."],
];

export function fill(t: string, v: Record<string, string>) {
  let s = t ?? "";
  for (const [k, x] of Object.entries(v)) s = s.split(`{${k}}`).join(x ?? "");
  return s.replace(/«\s*»/g, "").replace(/( · )( · )+/g, " · ").replace(/^\s*·\s*|\s*·\s*$/g, "")
    .replace(/\s*·\s*([.,])/g, "$1").replace(/:\s*$/, "").replace(/  +/g, " ").trim();
}
// Placeholders in a text that the template does not know (typos such as {επιχειρηση}).
export const unknownVars = (t: string, vars: string[]) => [...new Set([...t.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]))].filter((k) => !vars.includes(k));

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function emailHtml(o: { subject: string; body: string; button: string; href: string; footer: string }) {
  return '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#15132b">'
    + '<div style="background:#170a96;color:#fff;border-radius:14px 14px 0 0;padding:16px 20px;font-weight:800;font-size:20px">tutumu</div>'
    + '<div style="border:1px solid #e4e2f0;border-top:0;border-radius:0 0 14px 14px;padding:20px;background:#fff">'
    + `<h2 style="margin:0 0 10px;font-size:20px">${esc(o.subject)}</h2>`
    + `<p style="margin:0 0 18px;line-height:1.5;white-space:pre-line">${esc(o.body)}</p>`
    + `<a href="${esc(o.href)}" style="display:inline-block;background:#ffcc0d;color:#170a96;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:12px">${esc(o.button || "Άνοιξε το Tutumu")}</a>`
    + `</div><p style="color:#5f5c78;font-size:12px;margin-top:14px">${esc(o.footer)}</p></div>`;
}
export const footerOf = (t: Pick<Tpl, "audience">, v: Record<string, string>) => t.audience === "customer"
  ? `Λαμβάνεις αυτό το email επειδή η ${v["επιχείρηση"] ?? "επιχείρηση"} καταχώρισε το email σου ως πελάτη. Αν δεν σε αφορά, αγνόησέ το: δεν θα λάβεις άλλο.`
  : "Λαμβάνεις αυτό το email επειδή έχεις λογαριασμό στο Tutumu.";
