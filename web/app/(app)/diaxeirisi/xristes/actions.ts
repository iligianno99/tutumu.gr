"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { letter, sendEmail } from "@/lib/mail";
import { SITE } from "@/lib/site";

const s = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const ERR: Record<string, string> = {
  "empty message": "Γράψε θέμα και μήνυμα.",
  "no channel": "Διάλεξε τουλάχιστον έναν τρόπο αποστολής.",
  "user has no email": "Ο χρήστης δεν έχει email.",
  "no such user": "Ο χρήστης δεν βρέθηκε.",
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
      text: `${r.name ? `Γεια σου ${r.name.split(" ")[0]},\n\n` : ""}${body}\n\n${SITE}${link}`,
    });
    await supabase.from("admin_messages").update(res.ok ? { email_status: "sent", provider_id: res.id } : { email_status: "failed", email_error: res.error }).eq("id", r.id);
    revalidatePath(path);
    if (!res.ok) redirect(`${path}?error=${encodeURIComponent(`${inapp ? "Η ειδοποίηση στάλθηκε, το email όχι: " : "Το email δεν στάλθηκε: "}${res.error}`)}`);
    ok = inapp ? "both" : "email";
  }
  revalidatePath(path);
  redirect(`${path}?ok=${ok}`);
}
