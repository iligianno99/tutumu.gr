"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/Icon";
import ThemePick from "@/components/ThemePick";
import { NEWS_KEY } from "@/lib/whatsnew";
import type { NavItem } from "@/components/nav";

/** Avatar with the user's initials that opens the account menu (owner 31/12/2026): a dropdown on desktop, a bottom sheet on phones.
 *  `links` are the menu items with no other place on this screen; `signOut` is the server form. */
export default function UserMenu({ name, role, links, latest, signOut }: { name: string; role: string; links: NavItem[]; latest: string; signOut: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [mounted, setMounted] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setMounted(true), []);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const check = () => { try { setFresh(!!latest && (localStorage.getItem(NEWS_KEY) ?? "") < latest); } catch { /* private mode */ } };
    check();
    window.addEventListener("storage", check); window.addEventListener("tt-news-seen", check);
    return () => { window.removeEventListener("storage", check); window.removeEventListener("tt-news-seen", check); };
  }, [latest]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const out = (e: MouseEvent) => { const t = e.target as Node; if (box.current && !box.current.contains(t) && !(t as Element).closest?.(".um-btn")) setOpen(false); };
    document.addEventListener("keydown", key); document.addEventListener("mousedown", out);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("mousedown", out); };
  }, [open]);

  const ini = (name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("") || "?").toLocaleUpperCase("el");
  const news = latest !== "";
  return (
    <>
      <button type="button" className="ibtn um-btn" aria-label={fresh ? "Μενού λογαριασμού, έχει κάτι νέο" : "Μενού λογαριασμού"} title="Λογαριασμός" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="um-ini">{ini}</span>{fresh && <span className="news-dot" aria-hidden />}
      </button>
      {open && mounted && createPortal(<>
        <div className="um-scrim" onClick={() => setOpen(false)} aria-hidden />
        <div className="um-box" ref={box} role="menu">
          <div className="um-who"><span className="um-av">{ini}</span><div><b>{name}</b><span>{role}</span></div></div>
          <nav className="um-nav" onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
            {links.map((i) => <Link key={i.href} href={i.href}><Icon n={i.icon} s={19} /> {i.label}</Link>)}
            <Link href="/logariasmos"><Icon n="user" s={19} /> Λογαριασμός</Link>
            {news && <Link href="/ti-neo"><Icon n="megaphone" s={19} /> Τι νέο υπάρχει{fresh && <span className="um-dot" aria-label="νέο" />}</Link>}
          </nav>
          <div className="um-theme"><span><Icon n="contrast" s={19} /> Θέμα</span><ThemePick /></div>
          <div className="um-out">{signOut}</div>
        </div>
      </>, document.body)}
    </>
  );
}
