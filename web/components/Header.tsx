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
import UserMenu from "@/components/UserMenu";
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
  const latest = p && p.role !== "admin" ? latestNews(p.role === "business" ? "business" : "owner") : "";
  // Tab bar (phones): the role's main items; the rest go in the avatar menu.
  const tabs = p ? (() => { const t = NAV[p.role].filter((i) => !i.noTab && i.href !== "/logariasmos"); return t.slice(0, 5); })() : [];
  const extra = (on: (i: (typeof nav)[number]) => boolean) => nav.filter((i) => i.href !== "/logariasmos" && i.href !== "/ti-neo" && on(i));
  const out = <form action={signOut}><Pending /><button className="um-x"><Icon n="logout" s={19} /> Αποσύνδεση</button></form>;
  const menu = (links: typeof nav) => p && <UserMenu name={p.name || p.email || ""} role={ROLE[p.role]} links={links} latest={latest} signOut={out} />;
  const cta = p?.role === "owner" ? <Link className="hd-cta" href="/epixeiriseis"><Icon n="cal" s={18} /> Κλείσε ραντεβού</Link>
    : p?.role === "business" ? <Link className="hd-cta" href="/epixeirisi/rantevou?nea=1"><Icon n="plus" s={18} /> Νέα καταχώριση</Link> : null;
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
              {cta}
              {bell}
              {menu([])}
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
          {bell}
          {p ? menu(extra((i) => !tabs.some((t) => t.href === i.href))) : <>
            <Link className="ibtn" href="/eisodos" aria-label="Είσοδος"><Icon n="user" /></Link>
            <MobileMenu items={nav} title="Tutumu" footer={footer} />
          </>}
        </div>
      </header>
      {p && <TabBar items={tabs} />}
    </>
  );
}
