import type { Metadata } from "next";
import { newPassword } from "@/app/auth/actions";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";

export const metadata: Metadata = { title: "Νέος κωδικός", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="auth">
      <h1>Νέος κωδικός</h1>
      <Notice error={error} />
      <form action={newPassword}><Pending />
        <label htmlFor="password">Νέος κωδικός (τουλάχιστον 8 χαρακτήρες)</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <button className="btn full">Αποθήκευση</button>
      </form>
    </main>
  );
}
