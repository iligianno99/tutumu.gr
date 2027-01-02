"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole, greek } from "@/lib/auth";
import { NEEDS_Q } from "@/lib/bizNeeds";

export async function saveNeeds(form: FormData) {
  await requireRole("business");
  const p: Record<string, string> = {};
  for (const { k } of NEEDS_Q) p[k] = String(form.get(k) ?? "").trim().slice(0, 1500);
  const { error } = await (await createClient()).rpc("save_biz_needs", { p });
  if (error) redirect(`/epixeirisi/anagkes?error=${encodeURIComponent(greek(error.message))}`);
  revalidatePath("/epixeirisi");
  redirect("/epixeirisi/anagkes?ok=1");
}

/** «Όχι τώρα» (hides the card for the day) or, after 3 of them, «Παράλειψη» (hides it for 30 days; owner 02/01/2027). */
export async function dismissNeeds(form: FormData) {
  await requireRole("business");
  await (await createClient()).rpc("dismiss_biz_needs", { p_skip: form.get("skip") === "1" });
  revalidatePath("/epixeirisi");
  redirect("/epixeirisi");
}
