import { NextResponse, type NextRequest } from "next/server";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ttRedirect, ttToken } from "@/lib/tiktok";

// TikTok sends the admin back here with ?code&state: check the state, swap the code for tokens and keep them.
export async function GET(req: NextRequest) {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://tutumu.gr";
  const back = (q: string) => { if (!q.startsWith("ttok")) console.error("tiktok callback:", decodeURIComponent(q)); const r = NextResponse.redirect(`${site}/diaxeirisi/statistika?${q}#social`); r.cookies.delete({ name: "tt_oauth", path: "/api/tiktok" }); return r; };
  const p = await getProfile();
  if (p?.role !== "admin") return NextResponse.redirect(`${site}/eisodos`);
  const u = req.nextUrl.searchParams;
  if (u.get("error")) return back(`tterr=${encodeURIComponent(u.get("error_description") || u.get("error") || "denied")}`);
  const state = req.cookies.get("tt_oauth")?.value;
  if (!state || state !== u.get("state") || !u.get("code")) return back("tterr=state");
  const t = await ttToken({ grant_type: "authorization_code", code: u.get("code")!, redirect_uri: ttRedirect() });
  if (!t.access_token) return back(`tterr=${encodeURIComponent(t.error_description || t.error || "token")}`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("tiktok_auth_save", { p: t });
  if (error) return back("tterr=save");
  return back("ttok=1");
}
