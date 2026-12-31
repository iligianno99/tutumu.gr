import type { Role } from "@/lib/auth";
import type { IconName } from "@/components/Icon";

export type NavItem = { href: string; label: string; icon: IconName; also?: string[]; short?: string; squeeze?: boolean; noTab?: boolean }; // noTab: drawer and desktop header only; short: tab bar label; squeeze: short label also in the desktop header under 1440px // also: other paths that belong to this item

// "Η σελίδα μου": what drivers see about the business, edited in these sub-pages (tabs in components/BizTabs.tsx).
export const BIZ_PAGE: [string, string, IconName][] = [
  ["/epixeirisi/stoixeia", "Στοιχεία", "info"], ["/epixeirisi/fotografies", "Φωτογραφίες", "camera"], ["/epixeirisi/ypiresies", "Υπηρεσίες", "wrench"],
  ["/epixeirisi/prosfores", "Προσφορές", "percent"], ["/epixeirisi/orario", "Ωράριο", "clock"], ["/epixeirisi/kritikes", "Κριτικές", "star"],
];

// Main menu per role (desktop header, mobile drawer and bottom tab bar).
export const NAV: Record<Role, NavItem[]> = {
  owner: [
    { href: "/garage", label: "Γκαράζ", icon: "sportcar" },
    { href: "/rantevou", label: "Ραντεβού", icon: "cal" },
    { href: "/epixeiriseis", label: "Επιχειρήσεις", icon: "store" },
    { href: "/chrisima", label: "Χρήσιμα", icon: "book" },
    { href: "/ti-neo", label: "Τι νέο υπάρχει", icon: "megaphone", noTab: true },
    { href: "/logariasmos", label: "Λογαριασμός", icon: "user", noTab: true },
  ],
  business: [
    { href: "/epixeirisi", label: "Πίνακας ελέγχου", short: "Πίνακας", icon: "chart" },
    { href: "/epixeirisi/rantevou", label: "Ραντεβού", icon: "cal" },
    { href: "/epixeirisi/pelates", label: "Πελάτες", icon: "users" },
    { href: "/epixeirisi/stoixeia", label: "Η σελίδα μου", short: "Σελίδα", icon: "store", also: BIZ_PAGE.map(([h]) => h) },
    { href: "/epixeirisi/systaseis", label: "Συστάσεις", icon: "userplus", noTab: true },
    { href: "/ti-neo", label: "Τι νέο υπάρχει", icon: "megaphone", noTab: true },
    { href: "/logariasmos", label: "Λογαριασμός", icon: "user", noTab: true },
  ],
  admin: [
    { href: "/diaxeirisi", label: "Πίνακας ελέγχου", short: "Πίνακας", icon: "gauge" },
    { href: "/diaxeirisi/statistika", label: "Στατιστικά", icon: "chart" },
    { href: "/diaxeirisi/xristes", label: "Χρήστες", icon: "users" },
    { href: "/diaxeirisi/leads", label: "CRM", icon: "trophy" },
    { href: "/diaxeirisi/epixeiriseis", label: "Επιχειρήσεις", icon: "store" },
    { href: "/diaxeirisi/chrisima", label: "Χρήσιμα", icon: "book" },
    { href: "/diaxeirisi/minimata", label: "Μηνύματα", icon: "mail" },
    { href: "/logariasmos", label: "Λογαριασμός", icon: "user" },
  ],
};

// For visitors: sections of the landing page.
export const PUBLIC_NAV: NavItem[] = [
  { href: "/#ofeli", label: "Οφέλη", icon: "star" },
  { href: "/#pos", label: "Πώς δουλεύει", icon: "info" },
  { href: "/epixeiriseis", label: "Βρες επιχειρήσεις", icon: "search" },
  { href: "/chrisima", label: "Χρήσιμα", short: "Χρήσιμα", squeeze: true, icon: "book" },
];
// Separate, highlighted link for business owners (header and drawer).
export const BIZ_CTA = { href: "/gia-epixeiriseis", label: "Έχεις επιχείρηση;" };

// The item a path belongs to: the longest href that matches.
export function activeHref(items: NavItem[], path: string) {
  const hit = (h: string) => path === h || path.startsWith(h + "/");
  const own = items.find((i) => i.also?.some(hit));
  if (own) return own.href;
  return items.filter((i) => hit(i.href)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
