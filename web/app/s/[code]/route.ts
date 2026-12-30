import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Short links in SMS (tutumu.gr/s/<code>): sms_click() stores the click and returns the page to open.
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  let to = "/";
  if (/^[A-Za-z0-9]{4,12}$/.test(code)) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("sms_click", { p_code: code });
    if (typeof data === "string" && data.startsWith("/") && !data.startsWith("//")) to = data;
  }
  return NextResponse.redirect(new URL(to, req.url), 303);
}
