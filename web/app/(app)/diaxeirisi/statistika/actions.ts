"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const BACK = "/diaxeirisi/statistika";
const back = (q: string) => redirect(`${BACK}?${q}#diafimiseis`);

// Ad spend typed in by the admin (table ad_spend, migration 145): one amount per campaign (utm_campaign) and period.
export async function addSpend(form: FormData) {
  await requireRole("admin");
  const campaign = String(form.get("campaign") ?? "").trim();
  const platform = String(form.get("platform") ?? "meta");
  const amount = Number(String(form.get("amount") ?? "").replace(",", "."));
  const from = String(form.get("from") ?? ""), to = String(form.get("to") ?? "") || from;
  if (!/^[A-Za-z0-9_.-]{1,80}$/.test(campaign)) back(`adserr=${encodeURIComponent("Γράψε την καμπάνια όπως στο utm_campaign: λατινικά, αριθμοί, - _ .")}`);
  if (!(amount >= 0 && amount < 100000)) back(`adserr=${encodeURIComponent("Γράψε το ποσό σε ευρώ, π.χ. 35,50.")}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) back(`adserr=${encodeURIComponent("Διάλεξε από πότε έως πότε ξοδεύτηκε το ποσό.")}`);
  const supabase = await createClient();
  const { error } = await supabase.from("ad_spend").insert({ campaign, platform: ["meta", "google", "tiktok", "other"].includes(platform) ? platform : "other", amount, spent_from: from, spent_to: to });
  if (error) back(`adserr=${encodeURIComponent("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.")}`);
  revalidatePath(BACK);
  back("adsok=1");
}

export async function deleteSpend(form: FormData) {
  await requireRole("admin");
  const id = String(form.get("id") ?? "");
  const supabase = await createClient();
  await supabase.from("ad_spend").delete().eq("id", id);
  revalidatePath(BACK);
  back("adsok=2");
}

// Test events: sends one driver and one business CompleteRegistration to Meta's «Test events» tab only.
export async function testMeta(form: FormData) {
  await requireRole("admin");
  const code = String(form.get("code") ?? "").trim();
  if (!/^TEST[A-Za-z0-9]{1,20}$/.test(code)) back(`adserr=${encodeURIComponent("Βάλε τον κωδικό από το Test events, π.χ. TEST12345.")}`);
  const { sendMetaTest } = await import("@/lib/metaCapi");
  const r = await sendMetaTest(code);
  back(r.ok ? `adsok=3&adsmsg=${encodeURIComponent(r.msg)}` : `adserr=${encodeURIComponent(r.msg)}`);
}

// Στατιστικά → Social → «Αποσύνδεση TikTok»: forgets the stored tokens.
export async function disconnectTikTok() {
  await requireRole("admin");
  const supabase = await createClient();
  await supabase.rpc("tiktok_auth_clear");
  revalidatePath("/diaxeirisi/statistika");
  redirect("/diaxeirisi/statistika#social");
}
