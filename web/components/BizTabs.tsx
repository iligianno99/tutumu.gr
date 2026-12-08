"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["/epixeirisi", "Πίνακας"], ["/epixeirisi/stoixeia", "Στοιχεία"], ["/epixeirisi/fotografies", "Φωτογραφίες"],
  ["/epixeirisi/ypiresies", "Υπηρεσίες"], ["/epixeirisi/orario", "Ωράριο"], ["/epixeirisi/kritikes", "Κριτικές"],
] as const;

// Sub-pages of the business area. Scrolls sideways on small screens.
export default function BizTabs() {
  const path = usePathname();
  return (
    <nav className="biz-tabs" aria-label="Η επιχείρησή μου">
      {TABS.map(([href, label]) => <Link key={href} href={href} className={path === href ? "on" : undefined} aria-current={path === href ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}
