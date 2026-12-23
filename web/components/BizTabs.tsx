"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BIZ_PAGE } from "@/components/nav";
import Icon from "@/components/Icon";

// Sub-pages of "Η σελίδα μου" (what drivers see): tiles, 3 per row on phones, one row from 700px.
export default function BizTabs({ slug }: { slug: string }) {
  const path = usePathname();
  return (
    <>
    <div className="biz-sec"><span>Η σελίδα μου</span><Link href={`/epixeiriseis/${slug}`}><Icon n="eye" s={16} /> Δες την όπως οι οδηγοί</Link></div>
    <nav className="biz-tabs bk-tabs bt-6" aria-label="Η σελίδα μου">
      {BIZ_PAGE.map(([href, label, icon]) => <Link key={href} href={href} className={path === href ? "on" : undefined} aria-current={path === href ? "page" : undefined}><Icon n={icon} s={18} /><span>{label}</span></Link>)}
    </nav>
    </>
  );
}
