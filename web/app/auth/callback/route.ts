import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth";
import { visitFp } from "@/lib/visits";
import { reportMetaSignup } from "@/lib/metaCapi";

// Links in Supabase emails (confirm sign-up, reset password) and «Συνέχεια με Google» come back here with a one-time code.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next")) || "/garage";
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data: { user: me } } = await supabase.auth.getUser();
      // A brand-new account from Google: credit its first touch and the visit (email sign-ups do this in signUp).
      if (me && Date.now() - new Date(me.created_at).getTime() < 10 * 60_000 && me.app_metadata?.provider === "google") {
        const raw = request.cookies.get("tt_src")?.value;
        if (raw) { try { await supabase.rpc("set_signup_source", { p: JSON.parse(raw) }); } catch { /* attribution never blocks sign-in */ } }
        const fp = await visitFp();
        if (fp) await supabase.rpc("visit_converted", { p_fp: fp });
      }
      // First session of an account from a Meta ad click (email confirmed or Google): report the sign-up to Meta once.
      if (me && Date.now() - new Date(me.created_at).getTime() < 7 * 864e5) await reportMetaSignup(supabase, me.id);
      if (next !== "/garage") return NextResponse.redirect(origin + next);
      const { data: p } = await supabase.from("profiles").select("role").eq("id", me!.id).single();
      let home = p?.role === "business" ? "/epixeirisi" : p?.role === "admin" ? "/diaxeirisi" : "/garage";
      if (home === "/garage") { // a driver without a car goes straight to the quick add-car flow
        const { count } = await supabase.from("cars").select("id", { count: "exact", head: true }).eq("owner_id", me!.id);
        if (!count) home = "/garage/new";
      }
      return NextResponse.redirect(origin + home);
    }
  }
  return NextResponse.redirect(`${origin}/eisodos?error=${encodeURIComponent("Ο σύνδεσμος έληξε ή χρησιμοποιήθηκε ήδη.")}`);
}
