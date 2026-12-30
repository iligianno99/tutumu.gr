"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";

const OK_MSG: Record<string, string> = {
  "mk-on": "Θα λαμβάνεις προσφορές για τα αυτοκίνητά σου. Το πολύ 1 την εβδομάδα.",
  "mk-off": "Δεν θα λαμβάνεις προσφορές. Οι υπενθυμίσεις για τις λήξεις συνεχίζουν κανονικά.",
  "news-on": "Θα λαμβάνεις τα νέα του Tutumu με email.",
  "news-off": "Δεν θα λαμβάνεις τα νέα του Tutumu με email. Θα τα βλέπεις μόνο στις ειδοποιήσεις.",
};

// Turn promotional messages from businesses on or off (GDPR consent; the database keeps the time).
export async function saveMarketing(form: FormData): Promise<{ ok: boolean; msg: string }> {
  const me = await getProfile();
  if (!me) redirect("/eisodos");
  const on = form.get("marketing") === "on";
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ marketing_opt_in: on }).eq("id", me.id);
  return error ? { ok: false, msg: "Δεν αποθηκεύτηκε. Δοκίμασε ξανά." } : { ok: true, msg: OK_MSG[on ? "mk-on" : "mk-off"] };
}

export async function saveNews(form: FormData): Promise<{ ok: boolean; msg: string }> {
  const me = await getProfile();
  if (!me) redirect("/eisodos");
  const on = form.get("news") === "on";
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ news_opt_out: !on }).eq("id", me.id);
  return error ? { ok: false, msg: "Δεν αποθηκεύτηκε. Δοκίμασε ξανά." } : { ok: true, msg: OK_MSG[on ? "news-on" : "news-off"] };
}

export async function saveSms(form: FormData): Promise<{ ok: boolean; msg: string }> {
  const me = await getProfile();
  if (!me) redirect("/eisodos");
  const on = form.get("sms") === "on";
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ sms_opt_out: !on }).eq("id", me.id);
  return error ? { ok: false, msg: "Δεν αποθηκεύτηκε. Δοκίμασε ξανά." }
    : { ok: true, msg: on ? "Θα λαμβάνεις SMS για τα σημαντικά." : "Δεν θα λαμβάνεις SMS. Τα email και οι ειδοποιήσεις συνεχίζουν κανονικά." };
}

// Delete the account and everything in it. Photo files go first: the storage rules
// only allow it while their car or job still exists.
export async function deleteAccount(form: FormData) {
  const me = await getProfile();
  if (!me) redirect("/eisodos");
  const back = (e: string) => redirect(`/logariasmos?error=${encodeURIComponent(e)}#diagrafi`);
  if (me.role === "admin") back("Ο λογαριασμός διαχείρισης δεν διαγράφεται από εδώ.");
  if (String(form.get("confirm") ?? "").normalize("NFD").replace(/\p{M}/gu, "").trim().toUpperCase() !== "ΔΙΑΓΡΑΦΗ") back("Γράψε ΔΙΑΓΡΑΦΗ για να επιβεβαιώσεις.");
  const supabase = await createClient();
  const { data: cars } = await supabase.from("cars").select("id").eq("owner_id", me.id);
  const carIds = (cars ?? []).map((c) => c.id);
  if (carIds.length) {
    const { data: jobs } = await supabase.from("activities").select("id").in("car_id", carIds);
    const jobIds = (jobs ?? []).map((j) => j.id);
    const [{ data: cp }, { data: jp }] = await Promise.all([
      supabase.from("photos").select("path").in("car_id", carIds),
      jobIds.length ? supabase.from("photos").select("path").in("activity_id", jobIds) : Promise.resolve({ data: [] as { path: string }[] }),
    ]);
    const paths = [...(cp ?? []), ...(jp ?? [])].map((p) => p.path);
    for (let i = 0; i < paths.length; i += 100) await supabase.storage.from("media").remove(paths.slice(i, i + 100));
  }
  // Photos the driver sent with bookings (bookings/<id>/, migration 132).
  const { data: mine } = await supabase.from("bookings").select("id").eq("owner_id", me.id).limit(2000);
  if (mine?.length) {
    const { data: bp } = await supabase.from("booking_photos").select("path").in("booking_id", mine.map((b) => b.id));
    const paths = (bp ?? []).map((p) => p.path);
    for (let i = 0; i < paths.length; i += 100) await supabase.storage.from("media").remove(paths.slice(i, i + 100));
  }
  // A business's public photos (logo, cover, gallery) go too.
  const { data: bizs } = await supabase.from("businesses").select("id, logo_path, cover_path").eq("owner_id", me.id);
  for (const b of bizs ?? []) {
    // Everything in the business's folder, also files a failed upload may have left behind.
    const { data: files } = await supabase.storage.from("business-media").list(`businesses/${b.id}`, { limit: 1000 });
    const paths = [b.logo_path, b.cover_path, ...(files ?? []).map((f) => `businesses/${b.id}/${f.name}`)].filter((x): x is string => !!x);
    const uniq = [...new Set(paths)];
    for (let i = 0; i < uniq.length; i += 100) await supabase.storage.from("business-media").remove(uniq.slice(i, i + 100));
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) back("Δεν διαγράφηκε. Δοκίμασε ξανά ή γράψε μας.");
  await supabase.auth.signOut();
  redirect(`/eisodos?info=${encodeURIComponent("Ο λογαριασμός σου διαγράφηκε μαζί με όλα τα δεδομένα του.")}`);
}
