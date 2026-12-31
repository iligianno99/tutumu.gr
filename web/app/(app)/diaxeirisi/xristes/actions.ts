"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { letter, sendEmail, quota, unsubLink } from "@/lib/mail";
import { type AdminUser, readFilter, applyFilter, filterQuery, describe } from "@/lib/adminUsers";
import { SITE } from "@/lib/site";

const s = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const ERR: Record<string, string> = {
  "empty message": "Γράψε θέμα και μήνυμα.",
  "no channel": "Διάλεξε τουλάχιστον έναν τρόπο αποστολής.",
  "user has no email": "Ο χρήστης δεν έχει email.",
  "no such user": "Ο χρήστης δεν βρέθηκε.",
  "no recipients": "Δεν υπάρχουν παραλήπτες.",
  "too many": "Πολλοί παραλήπτες για μία αποστολή (έως 5.000).",
};

export async function sendUserMessage(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  const path = `/diaxeirisi/xristes/${id}`;
  const subject = s(f, "subject", 200);
  const body = s(f, "body", 4000);
  const inapp = f.get("inapp") === "on";
  const email = f.get("email") === "on";
  let link = s(f, "link", 300);
  if (link && !link.startsWith("/")) link = "";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_send_message", { p_user: id, p_subject: subject, p_body: body, p_inapp: inapp, p_email: email, p_link: link });
  if (error || !data) {
    const key = Object.keys(ERR).find((k) => error?.message.includes(k));
    redirect(`${path}?error=${encodeURIComponent(key ? ERR[key] : "Δεν στάλθηκε. Δοκίμασε ξανά.")}`);
  }
  const r = data as { id: string; email: string | null; name: string | null };
  let ok = inapp ? "inapp" : "";
  if (email && r.email) {
    const res = await sendEmail({
      to: r.email, toName: r.name, subject, tags: ["admin-message"],
      html: letter({ name: r.name, body, cta: link ? { label: "Άνοιξε το Tutumu", href: SITE + link } : { label: "Άνοιξε το Tutumu", href: SITE } }),
      text: `${r.name ? `👋 Γεια ${r.name.split(" ")[0]},\n\n` : ""}${body}\n\n${SITE}${link}`,
    });
    await supabase.from("admin_messages").update(res.ok ? { email_status: "sent", provider_id: res.id } : { email_status: "failed", email_error: res.error }).eq("id", r.id);
    revalidatePath(path);
    if (!res.ok) redirect(`${path}?error=${encodeURIComponent(`${inapp ? "Η ειδοποίηση στάλθηκε, το email όχι: " : "Το email δεν στάλθηκε: "}${res.error}`)}`);
    ok = inapp ? "both" : "email";
  }
  revalidatePath(path);
  redirect(`${path}?ok=${ok}`);
}

// One SMS to one user, sent at once (owner 31/12/2026; admin_send_sms checks opt-out, test accounts and the mobile).
export async function sendUserSms(f: FormData) {
  await requireRole("admin");
  const id = s(f, "id", 40);
  const path = `/diaxeirisi/xristes/${id}`;
  let link = s(f, "link", 300);
  if (link && !link.startsWith("/")) link = "/";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_send_sms", { p_user: id, p_text: s(f, "sms", 300), p_link: link || "/" });
  if (error || data) redirect(`${path}?error=${encodeURIComponent(data ? String(data) : "Το SMS δεν στάλθηκε. Δοκίμασε ξανά.")}#sms`);
  revalidatePath(path);
  redirect(`${path}?ok=sms#sms`);
}

// Bulk: recomputes the recipients from the same filters the admin saw, checks the daily allowance, then sends.
export async function sendBulk(f: FormData) {
  await requireRole("admin");
  const sp: Record<string, string | string[]> = {};
  for (const k of new Set(f.keys())) sp[k] = k === "u" ? f.getAll(k).map(String) : String(f.get(k) ?? "").slice(0, 120);
  const flt = readFilter(sp);
  const path = `/diaxeirisi/xristes/mazika${filterQuery(flt, {}, true)}`;
  const fail = (m: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(m)}`);
  const subject = s(f, "subject", 200);
  const body = s(f, "body", 4000);
  const inapp = f.get("inapp") === "on";
  const email = f.get("email") === "on";
  let link = s(f, "link", 300);
  if (link && !link.startsWith("/")) link = "";
  if (f.get("confirm") !== "on") fail("Επιβεβαίωσε την αποστολή.");

  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_users");
  const users = applyFilter((data ?? []) as AdminUser[], flt);
  if (String(users.length) !== s(f, "expect", 10)) fail(`Οι παραλήπτες άλλαξαν (τώρα ${users.length}). Έλεγξε και στείλε ξανά.`);
  if (email) {
    const need = users.filter((u) => u.email && !u.news_opt_out).length;
    const q = await quota();
    if ("error" in q) fail(`Δεν βρέθηκε το όριο αποστολής: ${q.error}`);
    else if (need > q.left) fail(`Θέλεις ${need} email αλλά σήμερα απομένουν ${q.left}. Στείλε σε λιγότερους ή αύριο.`);
  }

  const { data: res, error } = await supabase.rpc("admin_broadcast", {
    p_users: users.map((u) => u.id), p_subject: subject, p_body: body, p_inapp: inapp, p_email: email, p_link: link, p_audience: describe(flt),
  });
  if (error || !res) {
    const key = Object.keys(ERR).find((k) => error?.message.includes(k));
    fail(key ? ERR[key] : "Δεν στάλθηκε. Δοκίμασε ξανά.");
  }
  const r = res as { id: string; recipients: number; emails: { m: string; email: string; name: string | null; t: string }[] };
  let sent = 0, failed = 0;
  const href = SITE + link;
  const queue = [...r.emails];
  const worker = async () => {
    for (let x = queue.shift(); x; x = queue.shift()) {
      const unsub = unsubLink(x.t);
      const out = await sendEmail({
        to: x.email, toName: x.name, subject, tags: ["admin-broadcast"], unsub,
        html: letter({ name: x.name, body, cta: { label: "Άνοιξε το Tutumu", href }, unsub }),
        text: `${x.name ? `👋 Γεια ${x.name.split(" ")[0]},\n\n` : ""}${body}\n\n${href}\n\nΔεν θέλεις τέτοια email; ${unsub}`,
      });
      if (out.ok) sent++; else failed++;
      await supabase.from("admin_messages").update(out.ok ? { email_status: "sent", provider_id: out.id } : { email_status: "failed", email_error: out.error }).eq("id", x.m);
    }
  };
  await Promise.all(Array.from({ length: Math.min(5, queue.length) }, worker));
  if (r.emails.length) await supabase.from("admin_broadcasts").update({ sent, failed }).eq("id", r.id);
  revalidatePath("/diaxeirisi/xristes", "layout");
  redirect(`${path}${path.includes("?") ? "&" : "?"}ok=1&n=${r.recipients}${email ? `&e=${sent}&f=${failed}` : ""}`);
}
