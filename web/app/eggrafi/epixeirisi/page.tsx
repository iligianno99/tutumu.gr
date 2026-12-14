import Link from "next/link";
import type { Metadata } from "next";
import Notice from "@/components/Notice";
import SignUpForm from "@/components/SignUpForm";
import { createClient } from "@/lib/supabase/server";
import { getAreas } from "@/lib/directory";

export const metadata: Metadata = { title: "Εγγραφή επιχείρησης", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; lead?: string }> }) {
  const { error, lead: raw } = await searchParams;
  const lead = (raw ?? "").replace(/[^0-9a-f]/g, "").slice(0, 64);
  type Pre = { name: string; type: string | null; address: string | null; contact_name: string | null; phone: string | null; email: string | null };
  const supabase = lead ? await createClient() : null;
  const pre = supabase ? ((await supabase.rpc("lead_preview", { p_token: lead })).data as Pre[] | null)?.[0] : undefined;
  // The lead's area (lead_page, migration 60) fills the required «Περιοχή».
  const area = supabase && pre ? ((await supabase.rpc("lead_page", { p_token: lead })).data as { area: string | null } | null)?.area ?? "" : "";
  const areas = await getAreas();
  return (
    <main className="auth">
      <h1>Εγγραφή επιχείρησης</h1>
      <p className="meta">Δωρεάν καταχώριση, ραντεβού online και βιβλίο service πελατών.</p>
      <div className="tabs"><Link href="/eggrafi">Οδηγός</Link><Link className="on" href="/eggrafi/epixeirisi">Επιχείρηση</Link></div>
      <Notice error={error} />
      <SignUpForm business areas={areas} lead={pre ? lead : undefined} preBiz={pre ? { name: pre.name, type: pre.type ?? "", address: pre.address ?? "", area } : undefined} pre={pre ? { name: pre.contact_name ?? "", email: pre.email ?? "", phone: pre.phone ?? "" } : undefined} />
      <p className="meta" style={{ marginTop: 16 }}>Έχετε ήδη λογαριασμό; <Link href="/eisodos">Είσοδος</Link></p>
    </main>
  );
}
