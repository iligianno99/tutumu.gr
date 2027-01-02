"use server";
import { reportMetaSignup } from "@/lib/metaCapi";
import { isGrMobile, MOBILE_ERR } from "@/lib/phone";
import { validArea } from "@/lib/biz";
import { visitFp } from "@/lib/visits";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BUSINESS_TYPES, greek, homeOf, safeNext, type Role } from "@/lib/auth";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const back = (path: string, error: string, extra = "") =>
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}${extra}`);

async function siteUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return process.env.NEXT_PUBLIC_SITE_URL ?? `${proto}://${host}`;
}

export async function signIn(form: FormData) {
  const next = safeNext(str(form, "next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: str(form, "email"), password: String(form.get("password") ?? "") });
  if (error) back("/eisodos", greek(error.message), next ? `&next=${encodeURIComponent(next)}` : "");
  const { data: p } = await supabase.from("profiles").select("role").eq("id", data.user!.id).single();
  const role = (p?.role as Role) ?? "owner";
  // A driver without a car goes straight to the quick add-car flow.
  if (!next && role === "owner") {
    const { count } = await supabase.from("cars").select("id", { count: "exact", head: true }).eq("owner_id", data.user!.id);
    if (!count) redirect("/garage/new");
  }
  redirect(next || homeOf(role));
}

// The sign-up form's `src` field (lib/touch.ts), reduced to known keys and short strings.
function touchFrom(raw: string) {
  if (!raw || raw.length > 1500) return null;
  try {
    const j = JSON.parse(raw);
    const cut = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : null);
    return { c: cut(j.c, 20) ?? "direct", s: cut(j.s, 60), m: cut(j.m, 80), l: cut(j.l, 200), t: typeof j.t === "number" ? j.t : null,
      ...(typeof j.f === "string" && /^[A-Za-z0-9_-]{10,500}$/.test(j.f) && typeof j.ft === "number" ? { f: j.f, ft: Math.round(j.ft) } : {}) };
  } catch { return null; }
}

export async function signUp(form: FormData) {
  const business = str(form, "role") === "business";
  const invite = business ? "" : str(form, "prosklisi").replace(/[^0-9a-f]/g, "");
  const lead = business ? str(form, "lead").replace(/[^0-9a-f]/g, "").slice(0, 64) : "";
  const path = business ? `/eggrafi/epixeirisi${lead ? `?lead=${lead}` : ""}` : invite ? `/eggrafi?prosklisi=${invite}` : "/eggrafi";
  const password = String(form.get("password") ?? "");
  if (password.length < 8) back(path, "Ο κωδικός θέλει τουλάχιστον 8 χαρακτήρες.");
  if (!form.get("terms")) back(path, "Χρειάζεται να αποδεχτείς τους όρους χρήσης.");
  if (!isGrMobile(str(form, "phone"))) back(path, MOBILE_ERR);
  const meta: Record<string, string | boolean | object> = { role: business ? "business" : "owner", name: str(form, "name"), phone: str(form, "phone") };
  const src = touchFrom(String(form.get("src") ?? ""));
  if (src) meta.src = src; // first touch for the channels report (capture_signup_source trigger)
  if (invite) meta.invite = invite; // credits the inviting business in the channels report (capture_signup_source)
  if (business) {
    const type = str(form, "business_type");
    if (lead) meta.lead = lead; // links the sales lead when the business row is created (lead_claim_on_business)
    Object.assign(meta, { business_name: str(form, "business_name"), business_type: BUSINESS_TYPES.includes(type) ? type : BUSINESS_TYPES[0], address: str(form, "address"), area: str(form, "area").slice(0, 60) });
    if (!meta.business_name || !meta.address) back(path, "Συμπλήρωσε επωνυμία και διεύθυνση.");
    if (meta.area && !validArea(String(meta.area))) back(path, "Στην «Περιοχή» γράψε μόνο το όνομα της περιοχής, π.χ. Χαλάνδρι. Όχι email ή τηλέφωνο.");
  } else {
    meta.marketing = form.get("marketing") === "on";
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: str(form, "email"),
    password,
    options: { data: meta, emailRedirectTo: `${await siteUrl()}/auth/callback` },
  });
  if (error) back(path, greek(error.message));
  const fp = await visitFp();
  if (fp && !/^test-.*@tutumu\.gr$/i.test(str(form, "email"))) await supabase.rpc("visit_converted", { p_fp: fp }); // the visit chart's "became users"
  if (data.session && data.user) await reportMetaSignup(supabase, data.user.id); // no email confirmation: report the sign-up to Meta now
  if (!data.session) redirect(`/eisodos?info=${encodeURIComponent("Σου στείλαμε email. Πάτα τον σύνδεσμο για να ενεργοποιηθεί ο λογαριασμός.")}${invite ? `&next=/prosklisi/${invite}` : ""}`);
  if (invite) {
    const { data: car } = await supabase.rpc("claim_invite", { p_token: invite });
    redirect(car ? `/garage/${car}?ok=invite` : `/prosklisi/${invite}`);
  }
  redirect(business ? "/epixeirisi" : safeNext(str(form, "next")) || "/garage/new"); // new driver: add the car first
}

// «Συνέχεια με Google»: drivers only (businesses need the sign-up form). The first touch waits in a short cookie
// until /auth/callback, which sends it with set_signup_source() for a brand-new account.
export async function signInGoogle(form: FormData) {
  const next = safeNext(str(form, "next"));
  const from = str(form, "from") === "eggrafi" ? "/eggrafi" : "/eisodos";
  const src = touchFrom(String(form.get("src") ?? ""));
  if (src) (await cookies()).set("tt_src", JSON.stringify(src), { httpOnly: true, secure: true, sameSite: "lax", maxAge: 900, path: "/auth" });
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await siteUrl()}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`, queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) back(from, "Η σύνδεση με Google δεν είναι διαθέσιμη τώρα. Δοκίμασε με email.");
  redirect(data.url!);
}

export async function forgotPassword(form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(str(form, "email"), {
    redirectTo: `${await siteUrl()}/auth/callback?next=/neos-kodikos`,
  });
  if (error) back("/ksexasa-kodiko", greek(error.message));
  redirect(`/ksexasa-kodiko?sent=1`);
}

export async function newPassword(form: FormData) {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) back("/neos-kodikos", "Ο κωδικός θέλει τουλάχιστον 8 χαρακτήρες.");
  if (password !== String(form.get("password2") ?? "")) back("/neos-kodikos", "Οι δύο κωδικοί δεν είναι ίδιοι.");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) back("/neos-kodikos", greek(error.message));
  const { data: { user } } = await supabase.auth.getUser();
  const { data: p } = await supabase.from("profiles").select("role").eq("id", user!.id).single();
  redirect(homeOf((p?.role as Role) ?? "owner"));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
