"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";
import { activeHref, type NavItem } from "@/components/nav";

// App-style bottom tab bar for signed-in users on mobile.
export default function TabBar({ items }: { items: NavItem[] }) {
  const active = activeHref(items, usePathname());
  return (
    <nav className="tabbar" aria-label="Κύριο μενού">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={i.href === active ? "on" : ""} aria-current={i.href === active ? "page" : undefined}>
          <span className="tb-ic"><Icon n={i.icon} s={22} /></span>
          <span>{i.short ?? i.label}</span>
        </Link>
      ))}
    </nav>
  );
}
