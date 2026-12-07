import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth";

// For email templates that send token_hash instead of a code (works across devices).
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next")) || (type === "recovery" ? "/neos-kodikos" : "/garage");
  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash, type });
    if (!error) return NextResponse.redirect(origin + next);
  }
  return NextResponse.redirect(`${origin}/eisodos?error=${encodeURIComponent("Ο σύνδεσμος έληξε ή χρησιμοποιήθηκε ήδη.")}`);
}
