"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";

export async function setBusinessStatus(form: FormData) {
  await requireRole("admin");
  const status = String(form.get("status") ?? "");
  if (!["active", "rejected", "pending"].includes(status)) return;
  const supabase = await createClient();
  await supabase.from("businesses").update({ status }).eq("id", String(form.get("id")));
  revalidatePath("/diaxeirisi", "layout");
  revalidatePath("/epixeiriseis", "layout");
}
