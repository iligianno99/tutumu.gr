import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "owner" | "business" | "admin";
export type Profile = { id: string; role: Role; name: string; phone: string; email: string };

export const homeOf = (role: Role) => (role === "business" ? "/epixeirisi" : role === "admin" ? "/diaxeirisi" : "/garage");

export const BUSINESS_TYPES = ["Γενικό συνεργείο", "Car detailing", "Ηλεκτρολογείο", "Ελαστικά", "Πλυντήριο", "Φανοποιείο", "Ηχοσυστήματα", "Ενοικίαση αυτοκινήτων"];

// The signed-in user's profile, or null. Cached per request (header, menus and page share one lookup).
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  // Verified locally from the signed session token (no call to Supabase Auth); the profile read still goes through RLS.
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return null;
  const { data } = await supabase.from("profiles").select("id, role, name, phone, email").eq("id", uid).single();
  return (data as Profile) ?? null;
});

// For pages of one role: anyone else goes to their own home page.
export async function requireRole(role: Role): Promise<Profile> {
  const p = await getProfile();
  if (!p) redirect("/eisodos");
  if (p.role !== role) redirect(homeOf(p.role));
  return p;
}

// Only allow redirects to our own pages.
export const safeNext = (v: unknown) => (typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : "");

const MESSAGES: Record<string, string> = {
  "Invalid login credentials": "Λάθος email ή κωδικός.",
  "User already registered": "Υπάρχει ήδη λογαριασμός με αυτό το email.",
  "Email not confirmed": "Επιβεβαίωσε πρώτα το email σου από τον σύνδεσμο που σου στείλαμε.",
  "Password should be at least 6 characters.": "Ο κωδικός θέλει τουλάχιστον 6 χαρακτήρες.",
};
export const greek = (msg: string) =>
  MESSAGES[msg] ?? (/rate limit/i.test(msg) ? "Πολλές προσπάθειες. Δοκίμασε ξανά σε λίγο." : "Κάτι πήγε στραβά. Δοκίμασε ξανά.");
