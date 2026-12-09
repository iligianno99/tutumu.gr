"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;

export async function setNews(f: FormData) {
  const token = String(f.get("token") ?? "");
  const off = f.get("off") === "1";
  if (!UUID.test(token)) redirect("/");
  const supabase = await createClient();
  const { data } = await supabase.rpc("email_unsubscribe", { p_token: token, p_off: off });
  redirect(`/apegrafi/${token}?${data ? `ok=${off ? "off" : "on"}` : "error=1"}`);
}
