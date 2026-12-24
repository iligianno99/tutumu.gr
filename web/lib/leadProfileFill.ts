import type { createClient } from "@/lib/supabase/server";
import { leadProfile } from "@/lib/leadProfile";

/** Builds `leads.profile` for leads that have none yet (rows put in straight by SQL, e.g. a directory import), 500 at a time. */
export async function fillLeadProfiles(supabase: Awaited<ReturnType<typeof createClient>>) {
  for (let round = 0; round < 10; round++) {
    const { data } = await supabase.from("leads").select("id, name, type, area, address, notes").eq("profile", "{}").not("notes", "is", null).limit(500);
    if (!data?.length) return;
    const rows = data.map((l) => ({ id: l.id, name: l.name, profile: leadProfile(l) }));
    const { error } = await supabase.from("leads").upsert(rows, { onConflict: "id" });
    if (error || data.length < 500) return;
  }
}
