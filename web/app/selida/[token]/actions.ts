"use server";

import { createClient } from "@/lib/supabase/server";

/** The business opened its ready page: timeline row and cold → normal (lead_page_seen, migration 60). */
export async function pageSeen(token: string) {
  const t = String(token ?? "").replace(/[^0-9a-f]/g, "").slice(0, 64);
  if (t.length < 16) return;
  await (await createClient()).rpc("lead_page_seen", { p_token: t });
}
