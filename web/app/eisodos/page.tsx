import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import type { Metadata } from "next";
import { signIn } from "@/app/auth/actions";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import GoogleButton from "@/components/GoogleButton";

export const metadata: Metadata = { title: "Είσοδος", robots: { index: false } };
type SP = Promise<{ error?: string; info?: string; next?: string }>;

export default async function Page({ searchParams }: { searchParams: SP }) {
  const { error, info, next } = await searchParams;
  return (
    <main className="auth">
      <h1>Είσοδος</h1>
      <Notice error={error} info={info} />
      <GoogleButton next={next} from="eisodos" />
      <form action={signIn}><Pending />
        <input type="hidden" name="next" value={next ?? ""} />
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
        <label htmlFor="password">Κωδικός</label>
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
        <button className="btn full">Είσοδος</button>
      </form>
      <p className="meta" style={{ marginTop: 16 }}>
        <Link href="/ksexasa-kodiko">Ξέχασες τον κωδικό;</Link> · Νέος εδώ; <Link href="/eggrafi">Δωρεάν εγγραφή</Link>
      </p>
    </main>
  );
}
