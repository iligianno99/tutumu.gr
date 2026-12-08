"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// A signed-in driver accepts an invitation: the car, bookings and jobs move into their garage.
export async function acceptInvite(form: FormData) {
  const token = String(form.get("token") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_invite", { p_token: token });
  if (error) redirect(`/prosklisi/${encodeURIComponent(token)}?error=${encodeURIComponent(/[α-ωΑ-Ω]/.test(error.message) ? error.message : "Κάτι πήγε στραβά. Δοκίμασε ξανά.")}`);
  redirect(`/garage/${data}?ok=invite`);
}
