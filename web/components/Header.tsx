import Link from "next/link";
import Image from "next/image";
import { getProfile, homeOf } from "@/lib/auth";
import { signOut } from "@/app/auth/actions";
import Icon from "@/components/Icon";
import DeskNav from "@/components/DeskNav";
import MobileMenu from "@/components/MobileMenu";
import TabBar from "@/components/TabBar";
import { BIZ_CTA, NAV, PUBLIC_NAV } from "@/components/nav";
import { createClient } from "@/lib/supabase/server";
import Pending from "@/components/Pending";
import NewsBtn from "@/components/NewsBtn";
import { latestNews } from "@/lib/whatsnew";

const ROLE = { owner: "Οδηγός", business: "Επιχείρηση", admin: "Διαχειριστής" } as const;

export default async function Header() {
  const p = await getProfile();
  const nav = p ? NAV[p.role] : PUBLIC_NAV;
  let unread = 0;
  if (p) {
    const supabase = await createClient();
    const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", p.id).is("read_at", null);
    unread = count ?? 0;
  }
  const news = p && p.role !== "admin" && <NewsBtn latest={latestNews(p.role === "business" ? "business" : "owner")} />;
  const bell = p && (
    <Link className="ibtn" href="/eidopoiiseis" aria-label={unread ? `Ειδοποιήσεις, ${unread} νέες` : "Ειδοποιήσεις"}>
      <Icon n="bell" />{unread > 0 && <span className="badge-n">{unread > 9 ? "9+" : unread}</span>}
    </Link>
  );

  const footer = p ? (
    <>
      <div className="dr-who"><span className="dr-av"><Icon n="user" s={20} /></span><div><b>{p.name || p.email}</b><span>{ROLE[p.role]}</span></div></div>
      <form action={signOut}><Pending /><button className="btn ghost full"><Icon n="logout" s={20} /> Έξοδος</button></form>
    </>
  ) : (
    <>
      <Link className="btn yel full" href="/eggrafi">Δωρεάν εγγραφή</Link>
      <Link className="btn ghost full" href="/eisodos"><Icon n="login" s={20} /> Είσοδος</Link>
      <Link className="biz-cta full" href={BIZ_CTA.href}><Icon n="store" s={18} /> {BIZ_CTA.label}</Link>
    </>
  );

  return (
    <>
      <header className="top">
        <Link className="logo" href={p ? homeOf(p.role) : "/"}>
          <Image src="/logo-mark.png" alt="" width={62} height={32} priority />
          tutumu
        </Link>
        <DeskNav items={nav.filter((i) => i.href !== "/logariasmos" && i.href !== "/ti-neo")} />
        <div className="who desk">
          {p ? (
            <>
              {news}
              {bell}
              <Link className="ibtn" href="/logariasmos" aria-label="Λογαριασμός" title="Λογαριασμός"><Icon n="user" /></Link>
              <form action={signOut}><Pending /><button className="ibtn" aria-label="Έξοδος" title="Έξοδος"><Icon n="logout" /></button></form>
            </>
          ) : (
            <>
              <Link className="biz-cta" href={BIZ_CTA.href}><Icon n="store" s={16} /> {BIZ_CTA.label}</Link>
              <Link className="btn ghost sm" href="/eisodos">Είσοδος</Link>
              <Link className="btn yel sm" href="/eggrafi">Εγγραφή</Link>
            </>
          )}
        </div>
        <div className="mob">
          {news}
          {bell}
          {!p && <Link className="ibtn" href="/eisodos" aria-label="Είσοδος"><Icon n="user" /></Link>}
          <MobileMenu items={nav} title={p ? "Μενού" : "Tutumu"} footer={footer} />
        </div>
      </header>
      {p && (() => { const t = NAV[p.role].filter((i) => !i.noTab); return <TabBar items={t.length > 5 ? t.filter((i) => i.href !== "/logariasmos").slice(0, 5) : t} />; })()}
    </>
  );
}
