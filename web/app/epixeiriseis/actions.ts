"use server";
import { createClient } from "@/lib/supabase/server";

const WHAT = ["views", "call", "viber", "whatsapp", "email", "map", "web"];

// Count a visit or a contact click on a business page (the database ignores the business's own clicks).
export async function track(businessId: string, what: string) {
  if (!WHAT.includes(what) || !/^[0-9a-f-]{36}$/.test(businessId)) return;
  const supabase = await createClient();
  await supabase.rpc("track_business", { p_business: businessId, p_what: what });
}
