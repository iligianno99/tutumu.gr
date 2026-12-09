import { createClient } from "@/lib/supabase/server";

// One-click unsubscribe (RFC 8058): mail apps POST here from the List-Unsubscribe header.
export async function POST(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(token)) return new Response("bad token", { status: 400 });
  const supabase = await createClient();
  await supabase.rpc("email_unsubscribe", { p_token: token, p_off: true });
  return new Response("ok");
}
