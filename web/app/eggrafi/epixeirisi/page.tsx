import Link from "next/link";
import type { Metadata } from "next";
import Notice from "@/components/Notice";
import SignUpForm from "@/components/SignUpForm";

export const metadata: Metadata = { title: "Εγγραφή επιχείρησης", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="auth">
      <h1>Εγγραφή επιχείρησης</h1>
      <p className="meta">Δωρεάν καταχώριση, ραντεβού online και βιβλίο service πελατών.</p>
      <div className="tabs"><Link href="/eggrafi">Οδηγός</Link><Link className="on" href="/eggrafi/epixeirisi">Επιχείρηση</Link></div>
      <Notice error={error} />
      <SignUpForm business />
      <p className="meta" style={{ marginTop: 16 }}>Έχετε ήδη λογαριασμό; <Link href="/eisodos">Είσοδος</Link></p>
    </main>
  );
}
