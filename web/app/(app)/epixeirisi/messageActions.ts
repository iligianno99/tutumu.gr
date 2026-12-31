"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { greek } from "@/lib/auth";

export type MsgCheck = { ok: string[]; no_optin: number; recent: number };

/** Who of these customers would get a message now; the rest only as counts with the reason (no names). */
export async function checkMessage(owners: string[]): Promise<MsgCheck | null> {
  const ids = owners.filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 500);
  const { data, error } = await (await createClient()).rpc("biz_message_check", { p_owners: ids });
  if (error) return null;
  return data as MsgCheck;
}

/** Send: the database checks again that each is a customer, accepts messages and got none from us this week. */
export async function sendMessage(owners: string[], body: string, promo: string | null): Promise<{ ok: boolean; msg: string }> {
  const ids = owners.filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 500);
  const { data, error } = await (await createClient()).rpc("biz_message_send", { p_owners: ids, p_body: body, p_promo: promo || null });
  if (error) return { ok: false, msg: greek(error.message) };
  revalidatePath("/epixeirisi");
  const n = Number(data) || 0;
  return { ok: n > 0, msg: n === 0 ? "Δεν στάλθηκε σε κανέναν: έλεγξε ξανά ποιοι μπορούν να το πάρουν." : n === 1 ? "Το μήνυμα στάλθηκε σε 1 πελάτη." : `Το μήνυμα στάλθηκε σε ${n} πελάτες.` };
}
