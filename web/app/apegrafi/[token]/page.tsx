import type { Metadata } from "next";
import Link from "next/link";
import Pending from "@/components/Pending";
import { setNews } from "./actions";

export const metadata: Metadata = { title: "Ενημερωτικά email", robots: { index: false } };

// Link at the end of bulk emails. A button (not the visit itself) unsubscribes, so link scanners don't.
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  return (
    <main className="auth">
      {sp.error ? (
        <>
          <h1>Ο σύνδεσμος δεν βρέθηκε</h1>
          <p className="meta">Μπορείς να αλλάξεις τι email λαμβάνεις από τον λογαριασμό σου.</p>
          <Link className="btn full" href="/logariasmos">Λογαριασμός</Link>
        </>
      ) : sp.ok === "off" ? (
        <>
          <h1>Έγινε</h1>
          <p>Δεν θα λαμβάνεις πια ενημερωτικά email από το Tutumu. Οι υπενθυμίσεις για τα αυτοκίνητα και τα ραντεβού σου συνεχίζουν κανονικά.</p>
          <form action={setNews}><Pending /><input type="hidden" name="token" value={token} /><input type="hidden" name="off" value="0" />
            <button className="btn ghost full">Το πάτησα κατά λάθος, θέλω να τα λαμβάνω</button>
          </form>
        </>
      ) : sp.ok === "on" ? (
        <>
          <h1>Καλώς ήρθες πίσω</h1>
          <p>Θα λαμβάνεις ξανά τα ενημερωτικά email του Tutumu.</p>
          <Link className="btn full" href="/">Αρχική</Link>
        </>
      ) : (
        <>
          <h1>Ενημερωτικά email</h1>
          <p>Δεν θα σου στέλνουμε πια ενημερωτικά email (νέα του Tutumu, προσφορές, οδηγοί).</p>
          <p className="meta">Οι υπενθυμίσεις για ΚΤΕΟ, ασφάλεια, service και ραντεβού δεν επηρεάζονται.</p>
          <form action={setNews}><Pending /><input type="hidden" name="token" value={token} /><input type="hidden" name="off" value="1" />
            <button className="btn full">Διακοπή ενημερωτικών email</button>
          </form>
          <Link className="btn ghost full" href="/" style={{ marginTop: 10 }}>Τα κρατάω</Link>
        </>
      )}
    </main>
  );
}
