import Link from "next/link";
import Image from "next/image";
import { getProfile, homeOf } from "@/lib/auth";
import { signOut } from "@/app/auth/actions";

const NAV = {
  owner: [["/garage", "Γκαράζ"], ["/rantevou", "Ραντεβού"], ["/epixeiriseis", "Βρες επιχείρηση"], ["/logariasmos", "Λογαριασμός"]],
  business: [["/epixeirisi", "Πίνακας"], ["/epixeirisi/rantevou", "Ραντεβού"], ["/epixeirisi/stoixeia", "Η επιχείρησή μου"], ["/logariasmos", "Λογαριασμός"]],
  admin: [["/diaxeirisi", "Πίνακας"], ["/diaxeirisi/xristes", "Χρήστες"], ["/diaxeirisi/epixeiriseis", "Επιχειρήσεις"]],
} as const;

export default async function Header() {
  const p = await getProfile();
  const nav = p ? NAV[p.role] : [["/#ofeli", "Οφέλη"], ["/#pos", "Πώς δουλεύει"], ["/#epixeiriseis", "Για επιχειρήσεις"]];
  return (
    <header className="top">
      <Link className="logo" href={p ? homeOf(p.role) : "/"}>
        <Image src="/logo-mark.png" alt="" width={62} height={32} priority />
        tutumu
      </Link>
      <nav>{nav.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</nav>
      <div className="who">
        {p ? (
          <form action={signOut}><button className="btn ghost sm">Έξοδος</button></form>
        ) : (
          <>
            <Link className="btn ghost sm" href="/eisodos">Είσοδος</Link>
            <Link className="btn yel sm" href="/eggrafi">Εγγραφή</Link>
          </>
        )}
      </div>
    </header>
  );
}
