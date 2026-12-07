import Link from "next/link";
import type { Metadata } from "next";
import { forgotPassword } from "@/app/auth/actions";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";

export const metadata: Metadata = { title: "Ξέχασα τον κωδικό", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const { error, sent } = await searchParams;
  return (
    <main className="auth">
      <h1>Ξέχασες τον κωδικό;</h1>
      <p className="meta">Γράψε το email σου και θα σου στείλουμε σύνδεσμο για νέο κωδικό.</p>
      <Notice error={error} info={sent ? "Αν υπάρχει λογαριασμός με αυτό το email, θα λάβεις σύνδεσμο σε λίγα λεπτά." : undefined} />
      <form action={forgotPassword}><Pending />
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
        <button className="btn full">Αποστολή συνδέσμου</button>
      </form>
      <p className="meta" style={{ marginTop: 16 }}><Link href="/eisodos">← Πίσω στην είσοδο</Link></p>
    </main>
  );
}
