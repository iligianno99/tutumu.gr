"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";

export async function setBusinessStatus(form: FormData) {
  await requireRole("admin");
  const status = form.get("status") === "active" ? "active" : "rejected";
  const supabase = await createClient();
  await supabase.from("businesses").update({ status }).eq("id", String(form.get("id")));
  revalidatePath("/diaxeirisi");
}
