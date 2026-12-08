"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// One notification read (swipe, tap or the check button). The bell count in the header updates with the layout.
export async function markRead(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id).is("read_at", null);
  revalidatePath("/", "layout");
}
