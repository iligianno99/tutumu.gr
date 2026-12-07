import Link from "next/link";
import Image from "next/image";
import { getProfile, homeOf } from "@/lib/auth";
import { signOut } from "@/app/auth/actions";
import Icon from "@/components/Icon";
import MobileMenu from "@/components/MobileMenu";
import TabBar from "@/components/TabBar";
import { NAV, PUBLIC_NAV } from "@/components/nav";
import Pending from "@/components/Pending";

const ROLE = { owner: "Οδηγός", business: "Επιχείρηση", admin: "Διαχειριστής" } as const;

export default async function Header() {
  const p = await getProfile();
  const nav = p ? NAV[p.role] : PUBLIC_NAV;

  const footer = p ? (
    <>
      <div className="dr-who"><span className="dr-av"><Icon n="user" s={20} /></span><div><b>{p.name || p.email}</b><span>{ROLE[p.role]}</span></div></div>
      <form action={signOut}><Pending /><button className="btn ghost full"><Icon n="logout" s={20} /> Έξοδος</button></form>
    </>
  ) : (
    <>
      <Link className="btn yel full" href="/eggrafi">Δωρεάν εγγραφή</Link>
      <Link className="btn ghost full" href="/eisodos"><Icon n="login" s={20} /> Είσοδος</Link>
      <Link className="dr-biz" href="/eggrafi/epixeirisi"><Icon n="store" s={18} /> Εγγραφή επιχείρησης</Link>
    </>
  );

  return (
    <>
      <header className="top">
        <Link className="logo" href={p ? homeOf(p.role) : "/"}>
          <Image src="/logo-mark.png" alt="" width={62} height={32} priority />
          tutumu
        </Link>
        <nav className="desk">{nav.map((i) => <Link key={i.href} href={i.href}>{i.label}</Link>)}</nav>
        <div className="who desk">
          {p ? (
            <form action={signOut}><Pending /><button className="btn ghost sm">Έξοδος</button></form>
          ) : (
            <>
              <Link className="btn ghost sm" href="/eisodos">Είσοδος</Link>
              <Link className="btn yel sm" href="/eggrafi">Εγγραφή</Link>
            </>
          )}
        </div>
        <div className="mob">
          {!p && <Link className="ibtn" href="/eisodos" aria-label="Είσοδος"><Icon n="user" /></Link>}
          <MobileMenu items={nav} title={p ? "Μενού" : "Tutumu"} footer={footer} />
        </div>
      </header>
      {p && <TabBar items={NAV[p.role]} />}
    </>
  );
}
