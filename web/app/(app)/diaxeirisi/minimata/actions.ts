"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/mail";
import { SITE } from "@/lib/site";
import { brevo, INBOUND_BASE, smsHook } from "@/lib/inbound";
import { emailHtml, fill, footerOf, TPL_COLS, unknownVars, type Tpl } from "@/lib/emailTemplates";

const txt = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);

async function load(key: string) {
  const me = await requireRole("admin");
  const supabase = await createClient();
  const { data } = await supabase.from("email_templates").select(TPL_COLS).eq("key", key).maybeSingle();
  if (!data) redirect("/diaxeirisi/minimata");
  return { me, supabase, t: data as Tpl };
}

export async function saveTemplate(form: FormData) {
  const key = txt(form, "key", 60);
  const { me, supabase, t } = await load(key);
  const back = `/diaxeirisi/minimata/${key}`;
  const emoji = txt(form, "emoji", 8), subject = txt(form, "subject", 200), body = txt(form, "body", 3000), button = txt(form, "button", 40), sms = txt(form, "sms", 300).replace(/\s+/g, " ");
  if (!subject || !body) redirect(`${back}?error=${encodeURIComponent("Γράψε θέμα και κείμενο.")}`);
  const bad = unknownVars(`${subject} ${body} ${button} ${sms}`, t.vars);
  if (bad.length) redirect(`${back}?error=${encodeURIComponent(`Άγνωστα πεδία: ${bad.map((b) => `{${b}}`).join(", ")}. Διάλεξε από τη λίστα.`)}`);
  const { error } = await supabase.from("email_templates").update({ emoji, subject, body, button, sms, email: form.get("email") === "on", updated_at: new Date().toISOString(), updated_by: me.id }).eq("key", key);
  if (error) redirect(`${back}?error=${encodeURIComponent("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.")}`);
  revalidatePath("/diaxeirisi/minimata", "layout");
  redirect(`${back}?ok=saved`);
}

export async function resetTemplate(form: FormData) {
  const key = txt(form, "key", 60);
  const { me, supabase, t } = await load(key);
  await supabase.from("email_templates").update({ emoji: t.def_emoji, subject: t.def_subject, body: t.def_body, button: t.def_button, sms: t.def_sms, updated_at: new Date().toISOString(), updated_by: me.id }).eq("key", key);
  revalidatePath("/diaxeirisi/minimata", "layout");
  redirect(`/diaxeirisi/minimata/${key}?ok=reset`);
}

// Sends the text as it is in the editor (saved or not), filled with the example values, to the admin's address.
export async function sendTest(key: string, emoji: string, subject: string, body: string, button: string): Promise<{ ok: true; to: string } | { ok: false; error: string }> {
  const { supabase, t } = await load(String(key).slice(0, 60));
  const { data: to } = await supabase.rpc("admin_alert_address");
  if (!to) return { ok: false, error: "Δεν βρέθηκε διεύθυνση διαχειριστή." };
  const v = t.sample ?? {};
  const s = fill(String(subject).slice(0, 200), v), b = fill(String(body).slice(0, 3000), v), btn = fill(String(button).slice(0, 40), v);
  const r = await sendEmail({ to: String(to), subject: `${String(emoji).slice(0, 8) ? `${String(emoji).slice(0, 8)} ` : ""}[Δοκιμή] ${s}`, text: `${b}\n\n${SITE}`, html: emailHtml({ subject: s, body: b, button: btn, href: SITE, site: SITE, footer: footerOf(t, v) }), tags: ["template-test"] });
  return r.ok ? { ok: true, to: String(to) } : { ok: false, error: r.error };
}

// Test SMS of the text in the editor, filled with the example values, to the admin's own mobile (admin_sms_test).
export async function sendSmsTest(key: string, text: string): Promise<{ ok: boolean; msg: string }> {
  await load(String(key).slice(0, 60));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_sms_test", { p_key: key, p_text: String(text).slice(0, 300) });
  if (error) return { ok: false, msg: "Δεν στάλθηκε. Δοκίμασε ξανά." };
  if (data) return { ok: false, msg: String(data) };
  return { ok: true, msg: "Στάλθηκε στο κινητό σου. Το αποτέλεσμα φαίνεται σε λίγα λεπτά στην καρτέλα SMS." };
}

const MODES = ["off", "admin", "all"] as const;
export async function saveSmsMode(form: FormData) {
  await requireRole("admin");
  const mode = String(form.get("mode"));
  if (!(MODES as readonly string[]).includes(mode)) redirect("/diaxeirisi/minimata?v=sms");
  const supabase = await createClient();
  const { error } = await supabase.from("sms_settings").update({ mode, updated_at: new Date().toISOString() }).eq("id", true);
  revalidatePath("/diaxeirisi/minimata");
  redirect(`/diaxeirisi/minimata?v=sms${error ? `&error=${encodeURIComponent("Δεν αποθηκεύτηκε.")}` : "&ok=mode"}`);
}

// Registers Brevo's SMS delivery webhook (migration 140): delivered / soft / hard bounce into sms_log, one retry on soft bounce.
export async function setupSmsHook() {
  await requireRole("admin");
  const back = "/diaxeirisi/minimata?v=sms";
  const supabase = await createClient();
  const { data: secret, error } = await supabase.rpc("crm_inbound_secret");
  if (error || !secret) redirect(`${back}&error=${encodeURIComponent("Δεν βρέθηκε ο κωδικός στη βάση.")}`);
  const cur = await smsHook();
  if (cur.ok) redirect(`${back}&ok=hook`);
  // Brevo documents only some SMS event names (delivered, softBounce…), so try the fullest set first and fall back.
  const sets = [["delivered", "softBounce", "hardBounce", "rejected"], ["delivered", "softBounce", "hardBounce"], ["delivered", "softBounce", "rejected"], ["delivered", "softBounce"]];
  let last = "";
  for (const events of sets) {
    const r = await brevo("/webhooks", { method: "POST", body: JSON.stringify({ type: "transactional", channel: "sms", events, url: `${INBOUND_BASE}/api/sms/${secret}`, description: "Tutumu: SMS delivery reports" }) });
    if (r.ok) redirect(`${back}&ok=hook`);
    last = `(${r.status}): ${(await r.text()).slice(0, 200)}`;
    if (r.status !== 400) break;
  }
  redirect(`${back}&error=${encodeURIComponent(`Το Brevo δεν το δέχτηκε ${last}`)}`);
  redirect(`${back}&ok=hook`);
}
