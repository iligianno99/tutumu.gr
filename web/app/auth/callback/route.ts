import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth";

// Links in Supabase emails (confirm sign-up, reset password) come back here with a one-time code.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next")) || "/garage";
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (next !== "/garage") return NextResponse.redirect(origin + next);
      const { data: { user } } = await supabase.auth.getUser();
      const { data: p } = await supabase.from("profiles").select("role").eq("id", user!.id).single();
      const home = p?.role === "business" ? "/epixeirisi" : p?.role === "admin" ? "/diaxeirisi" : "/garage";
      return NextResponse.redirect(origin + home);
    }
  }
  return NextResponse.redirect(`${origin}/eisodos?error=${encodeURIComponent("Ο σύνδεσμος έληξε ή χρησιμοποιήθηκε ήδη.")}`);
}
