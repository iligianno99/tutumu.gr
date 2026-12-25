import type { Metadata } from "next";
import { newPassword } from "@/app/auth/actions";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import NewPasswordFields from "@/components/NewPasswordFields";

export const metadata: Metadata = { title: "Νέος κωδικός", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="auth">
      <h1>Νέος κωδικός</h1>
      <Notice error={error} />
      <form action={newPassword}><Pending />
        <NewPasswordFields />
        <button className="btn full">Αποθήκευση</button>
      </form>
    </main>
  );
}
