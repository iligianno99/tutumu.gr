import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { visitFp } from "@/lib/visits";

// One page view (sent by components/VisitTracker). Returns nothing; failures are ignored.
export async function POST(req: Request) {
  const path = (await req.text()).slice(0, 300);
  const fp = await visitFp();
  if (fp && path.startsWith("/") && !path.startsWith("/api")) {
    const supabase = await createClient();
    await supabase.rpc("track_visit", { p_fp: fp, p_path: path });
  }
  return new NextResponse(null, { status: 204 });
}
