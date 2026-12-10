import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Email buttons point here: notification_click() stores the click (for the reminder stats) and returns the page to open.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let to = "/eidopoiiseis";
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("notification_click", { p_id: id });
    if (typeof data === "string" && data.startsWith("/") && !data.startsWith("//")) to = data;
  }
  return NextResponse.redirect(new URL(to, req.url), 303);
}
