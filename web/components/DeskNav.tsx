"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeHref, type NavItem } from "@/components/nav";

// Desktop header menu with the current section marked.
export default function DeskNav({ items }: { items: NavItem[] }) {
  const active = activeHref(items, usePathname());
  return (
    <nav className="desk">{items.map((i) => (
      <Link key={i.href} href={i.href} className={i.href === active ? "on" : undefined} aria-current={i.href === active ? "page" : undefined}>{i.label}</Link>
    ))}</nav>
  );
}
