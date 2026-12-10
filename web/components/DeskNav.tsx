"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeHref, type NavItem } from "@/components/nav";
import Icon from "@/components/Icon";

// Desktop header menu with the current section marked.
export default function DeskNav({ items }: { items: NavItem[] }) {
  const active = activeHref(items, usePathname());
  return (
    <nav className="desk">{items.map((i) => (
      <Link key={i.href} href={i.href} className={i.href === active ? "on" : undefined} aria-current={i.href === active ? "page" : undefined}><Icon n={i.icon} s={17} />{i.squeeze && i.short ? <><span className="l-long">{i.label}</span><span className="l-short">{i.short}</span></> : i.label}</Link>
    ))}</nav>
  );
}
