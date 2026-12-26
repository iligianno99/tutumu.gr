"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function linkMeta(fd: FormData) {
  await requireRole("admin");
  const supabase = await createClient();
  const lead = String(fd.get("lead") ?? "");
  const { error } = await supabase.rpc("meta_link", { p_inbox: Number(fd.get("inbox")), p_lead: lead });
  if (error) redirect("/diaxeirisi/leads/meta?error=" + encodeURIComponent(error.message));
  revalidatePath(`/diaxeirisi/leads/${lead}`);
  redirect("/diaxeirisi/leads/meta?ok=1");
}

export async function dismissMeta(fd: FormData) {
  await requireRole("admin");
  const supabase = await createClient();
  await supabase.rpc("meta_dismiss", { p_inbox: Number(fd.get("inbox")) });
  redirect("/diaxeirisi/leads/meta");
}
