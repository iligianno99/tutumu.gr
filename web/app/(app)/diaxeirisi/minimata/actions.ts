"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/mail";
import { SITE } from "@/lib/site";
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
  const emoji = txt(form, "emoji", 8), subject = txt(form, "subject", 200), body = txt(form, "body", 3000), button = txt(form, "button", 40);
  if (!subject || !body) redirect(`${back}?error=${encodeURIComponent("Γράψε θέμα και κείμενο.")}`);
  const bad = unknownVars(`${subject} ${body} ${button}`, t.vars);
  if (bad.length) redirect(`${back}?error=${encodeURIComponent(`Άγνωστα πεδία: ${bad.map((b) => `{${b}}`).join(", ")}. Διάλεξε από τη λίστα.`)}`);
  const { error } = await supabase.from("email_templates").update({ emoji, subject, body, button, email: form.get("email") === "on", updated_at: new Date().toISOString(), updated_by: me.id }).eq("key", key);
  if (error) redirect(`${back}?error=${encodeURIComponent("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.")}`);
  revalidatePath("/diaxeirisi/minimata", "layout");
  redirect(`${back}?ok=saved`);
}

export async function resetTemplate(form: FormData) {
  const key = txt(form, "key", 60);
  const { me, supabase, t } = await load(key);
  await supabase.from("email_templates").update({ emoji: t.def_emoji, subject: t.def_subject, body: t.def_body, button: t.def_button, updated_at: new Date().toISOString(), updated_by: me.id }).eq("key", key);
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
