"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function linkMeta(fd: FormData) {
  await requireRole("admin");
  const supabase = await createClient();
  const lead = String(fd.get("lead") ?? "");
  const toLead = !!(fd.get("back") || fd.get("meta")); // from the lead page, or from the new-lead form's duplicate warning
  const { error } = await supabase.rpc("meta_link", { p_inbox: Number(fd.get("inbox") ?? fd.get("meta")), p_lead: lead });
  const back = toLead ? `/diaxeirisi/leads/${lead}` : "/diaxeirisi/leads/meta";
  if (error) redirect(back + "?error=" + encodeURIComponent(error.message));
  revalidatePath(`/diaxeirisi/leads/${lead}`);
  redirect(toLead ? `${back}?ok=meta#log` : `${back}?ok=1`);
}

export async function dismissMeta(fd: FormData) {
  await requireRole("admin");
  const supabase = await createClient();
  await supabase.rpc("meta_dismiss", { p_inbox: Number(fd.get("inbox")) });
  const back = String(fd.get("back") ?? "");
  redirect(/^[0-9a-f-]{36}$/.test(back) ? `/diaxeirisi/leads/${back}#log` : "/diaxeirisi/leads/meta");
}

// Live lead search for linking a sender (typed text → up to 8 leads by name, Instagram, Facebook, area or phone).
export async function searchLeads(q: string): Promise<{ id: string; name: string; area: string | null; instagram: string | null }[]> {
  await requireRole("admin");
  const t = q.trim().replace(/[%,()*]/g, " ").slice(0, 60);
  if (t.length < 2) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("leads").select("id, name, area, instagram")
    .or(`name.ilike.%${t}%,instagram.ilike.%${t}%,facebook.ilike.%${t}%,area.ilike.%${t}%,phone.ilike.%${t}%`)
    .order("updated_at", { ascending: false }).limit(8);
  return data ?? [];
}
