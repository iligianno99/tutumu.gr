"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/Icon";
import { activeHref, type NavItem } from "@/components/nav";

// Hamburger button and the drawer it opens (mobile only). `footer` is rendered by the server
// (sign-in buttons, or the user's name and the sign-out form).
// The scrim and drawer are rendered into <body>, outside the sticky header: on iPhone a full-screen fixed element
// inside the sticky header made the header's indigo fill large parts of the screen.
export default function MobileMenu({ items, title, footer }: { items: NavItem[]; title: string; footer: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const path = usePathname();
  const active = activeHref(items, path);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <button className="ibtn" aria-label="Μενού" aria-expanded={open} aria-controls="drawer" onClick={() => setOpen(true)}>
        <Icon n="menu" />
      </button>
      {mounted && createPortal(<>
      <div className={"scrim" + (open ? " on" : "")} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside id="drawer" className={"drawer" + (open ? " on" : "")} aria-hidden={!open} inert={!open}>
        <div className="dr-h">
          <b>{title}</b>
          <button className="ibtn dark" aria-label="Κλείσιμο" onClick={() => setOpen(false)}><Icon n="x" /></button>
        </div>
        <nav className="dr-nav">
          {items.map((i) => (
            <Link key={i.href} href={i.href} className={i.href === active ? "on" : ""} onClick={() => setOpen(false)}>
              <span className="dr-ic"><Icon n={i.icon} s={20} /></span>{i.label}<Icon n="chevron" s={18} />
            </Link>
          ))}
        </nav>
        <div className="dr-f" onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>{footer}</div>
      </aside>
      </>, document.body)}
    </>
  );
}
