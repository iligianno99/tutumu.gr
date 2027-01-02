import "server-only";
import { SITE } from "@/lib/site";
import { emailSubject, esc, btnText, emailDoc, GMAIL_DARK_CSS } from "@/lib/emailTemplates";

// Email through Brevo (transactional API). Key in BREVO_API_KEY (Vercel).
// Sender: MAIL_FROM ("Όνομα <email>") or else the first active sender in Brevo, preferring one @tutumu.gr.
// BREVO_SANDBOX=1 validates without delivering (for tests).

type Sender = { name: string; email: string };
let cached: { s: Sender; at: number } | null = null;

const API = "https://api.brevo.com/v3";
const headers = () => ({ "api-key": process.env.BREVO_API_KEY ?? "", accept: "application/json", "content-type": "application/json" });

async function sender(): Promise<Sender> {
  const env = process.env.MAIL_FROM?.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (env) return { name: env[1] || "Tutumu", email: env[2] };
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.s;
  const r = await fetch(`${API}/senders`, { headers: headers(), cache: "no-store" });
  if (!r.ok) throw new Error(r.status === 401 ? "Το κλειδί του Brevo δεν είναι σωστό." : `Brevo ${r.status}`);
  const list = ((await r.json()).senders ?? []) as { name: string; email: string; active: boolean }[];
  const ok = list.filter((x) => x.active);
  const pick = ok.find((x) => x.email.endsWith("@tutumu.gr")) ?? ok[0];
  if (!pick) throw new Error("Δεν υπάρχει ενεργός αποστολέας στο Brevo.");
  cached = { s: { name: "Tutumu", email: pick.email }, at: Date.now() };
  return cached.s;
}

// Plain text (paragraphs split by blank lines) → branded HTML.
export function letter(o: { name?: string | null; body: string; cta?: { label: string; href: string } | null; footer?: string; unsub?: string }) {
  const paras = o.body.trim().split(/\n\s*\n/).map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const hi = o.name ? `<p style="margin:0 0 14px">👋 Γεια ${esc(o.name.split(" ")[0])},</p>` : "";
  const cta = o.cta ? `<p style="margin:22px 0;text-align:center"><a href="${esc(o.cta.href)}" style="background:#170a96;background-image:linear-gradient(#170a96,#170a96);color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700;display:inline-block">${btnText(esc(o.cta.label))}</a></p>` : "";
  return `<!doctype html><html lang="el"><head><meta charset="utf-8"><style>${GMAIL_DARK_CSS}</style></head><body class="body" style="margin:0;background:#f4f4f8;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1a1a2e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td align="center" style="background:#170a96;background-image:linear-gradient(#170a96,#170a96);padding:18px 24px;text-align:center"><img src="${SITE}/email-logo.png" width="147" height="33" alt="tutumu" style="display:inline-block;border:0;color:#fff;font-size:22px;font-weight:800"></td></tr>
<tr><td style="padding:24px;font-size:16px;line-height:1.55">${hi}${paras}${cta}</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid #eee;font-size:12px;color:#777">${esc(o.footer ?? "Λαμβάνεις αυτό το μήνυμα επειδή έχεις λογαριασμό στο Tutumu.")}<br><a href="${SITE}" style="color:#170a96">${SITE.replace(/^https?:\/\//, "")}</a>${o.unsub ? ` · <a href="${esc(o.unsub)}" style="color:#777">Δεν θέλω τέτοια email</a>` : ""}</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendEmail(o: { to: string; toName?: string | null; subject: string; html: string; text: string; tags?: string[]; unsub?: string }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!process.env.BREVO_API_KEY) return { ok: false, error: "Λείπει το BREVO_API_KEY." };
  try {
    const from = await sender();
    const r = await fetch(`${API}/smtp/email`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        sender: from, replyTo: { email: from.email, name: from.name },
        to: [{ email: o.to, ...(o.toName ? { name: o.toName } : {}) }],
        subject: emailSubject(o.subject), htmlContent: emailDoc(o.html), textContent: o.text, tags: o.tags,
        headers: {
          // Brevo reads the sandbox switch from the message headers, not the HTTP request.
          ...(process.env.BREVO_SANDBOX === "1" ? { "X-Sib-Sandbox": "drop" } : {}),
          ...(o.unsub ? { "List-Unsubscribe": `<${o.unsub.replace("/apegrafi/", "/api/apegrafi/")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {}),
        },
      }),
      cache: "no-store",
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: j.message ? `Brevo: ${j.message}` : `Brevo ${r.status}` };
    return { ok: true, id: String(j.messageId ?? "") };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Αποτυχία αποστολής" };
  }
}

export const unsubLink = (token: string) => `${SITE}/apegrafi/${token}`;

// Today's sending allowance. Brevo's free plan has a daily limit; `credits` is what is left today.
export type Quota = { used: number; left: number; limit: number; plan: string } | { error: string };
export async function quota(): Promise<Quota> {
  if (!process.env.BREVO_API_KEY) return { error: "Λείπει το BREVO_API_KEY." };
  try {
    const d = new Date().toISOString().slice(0, 10);
    const [a, st] = await Promise.all([
      fetch(`${API}/account`, { headers: headers(), cache: "no-store" }),
      fetch(`${API}/smtp/statistics/aggregatedReport?startDate=${d}&endDate=${d}`, { headers: headers(), cache: "no-store" }),
    ]);
    if (!a.ok) return { error: `Brevo ${a.status}` };
    const plans = ((await a.json()).plan ?? []) as { type: string; credits: number; creditsType: string }[];
    const p = plans.find((x) => x.creditsType === "sendLimit") ?? plans[0];
    const used = st.ok ? Number((await st.json()).requests ?? 0) : 0;
    const left = Math.max(0, Math.floor(Number(p?.credits ?? 0)));
    return { used, left, limit: p?.type === "free" ? 300 : used + left, plan: p?.type ?? "" };
  } catch {
    return { error: "Δεν βρέθηκε το όριο αποστολής." };
  }
}
