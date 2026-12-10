import Link from "next/link";
import type { Metadata } from "next";
import Notice from "@/components/Notice";
import { createClient } from "@/lib/supabase/server";
import SignUpForm from "@/components/SignUpForm";
import GoogleButton from "@/components/GoogleButton";

export const metadata: Metadata = { title: "Εγγραφή", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; prosklisi?: string }> }) {
  const { error, next, prosklisi } = await searchParams;
  // Invitation from a business: prefill the details it entered.
  const inv = prosklisi ? (await (await createClient()).rpc("invite_info", { p_token: prosklisi })).data as { business: string; name: string; email: string; phone: string; claimed: boolean } | null : null;
  const invite = inv && !inv.claimed ? prosklisi : undefined;
  return (
    <main className="auth">
      <h1>Εγγραφή</h1>
      <p className="meta">{invite ? `Η επιχείρηση ${inv!.business} σου άνοιξε βιβλίο service. Φτιάξε κωδικό και είσαι έτοιμος.` : "Δωρεάν, σε ένα λεπτό."}</p>
      {!invite && <div className="tabs"><Link className="on" href="/eggrafi">Οδηγός</Link><Link href="/eggrafi/epixeirisi">Επιχείρηση</Link></div>}
      <Notice error={error} />
      {!invite && <GoogleButton next={next} from="eggrafi" />}
      <SignUpForm business={false} next={next} invite={invite} pre={invite ? { name: inv!.name, email: inv!.email, phone: inv!.phone } : undefined} />
      <p className="meta" style={{ marginTop: 16 }}>Έχεις ήδη λογαριασμό; <Link href={invite ? `/eisodos?next=${encodeURIComponent(`/prosklisi/${invite}`)}` : next ? `/eisodos?next=${encodeURIComponent(next)}` : "/eisodos"}>Είσοδος</Link></p>
    </main>
  );
}
