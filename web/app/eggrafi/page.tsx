import Link from "next/link";
import type { Metadata } from "next";
import Notice from "@/components/Notice";
import SignUpForm from "@/components/SignUpForm";

export const metadata: Metadata = { title: "Εγγραφή", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="auth">
      <h1>Εγγραφή</h1>
      <p className="meta">Δωρεάν, σε ένα λεπτό.</p>
      <div className="tabs"><Link className="on" href="/eggrafi">Οδηγός</Link><Link href="/eggrafi/epixeirisi">Επιχείρηση</Link></div>
      <Notice error={error} />
      <SignUpForm business={false} />
      <p className="meta" style={{ marginTop: 16 }}>Έχεις ήδη λογαριασμό; <Link href="/eisodos">Είσοδος</Link></p>
    </main>
  );
}
