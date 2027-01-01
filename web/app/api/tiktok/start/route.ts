import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getProfile } from "@/lib/auth";
import { TT_SCOPES, ttConfigured, ttRedirect } from "@/lib/tiktok";

// «Σύνδεση TikTok» (admin only): sends the admin to TikTok's consent page with a one-time state in a short cookie.
export async function GET() {
  const p = await getProfile();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://tutumu.gr";
  if (p?.role !== "admin") return NextResponse.redirect(`${site}/eisodos`);
  if (!ttConfigured()) return NextResponse.redirect(`${site}/diaxeirisi/statistika?tterr=keys#social`);
  const state = randomBytes(16).toString("hex");
  const q = new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY!, scope: TT_SCOPES, response_type: "code", redirect_uri: ttRedirect(), state });
  const res = NextResponse.redirect(`https://www.tiktok.com/v2/auth/authorize/?${q}`);
  res.cookies.set("tt_oauth", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/tiktok", maxAge: 600 });
  return res;
}
