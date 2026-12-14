// Public guides for drivers («Χρήσιμα»): one entry per page under /chrisima, newest first. The index, the sitemap,
// share images and «Σχετικά» read this list. Cover: public/chrisima/<slug>.jpg (scripts/guide-cover.cjs, 1200x630).
import type { IconName } from "@/components/Icon";

export const CATEGORIES = ["Προθεσμίες", "Κόστη", "Συντήρηση"] as const;
export type Guide = {
  slug: string; title: string; desc: string; icon: IconName; category: (typeof CATEGORIES)[number];
  published: string; updated: string; minutes: number;
};

export const GUIDES: Guide[] = [
  { slug: "taxidi-giortes", title: "Ταξίδι για τις γιορτές: τι ελέγχεις στο αυτοκίνητο", desc: "Χαρτιά, λάστιχα, αλυσίδες, μπαταρία και πορτμπαγκάζ. Τι ελέγχεις σε 15 λεπτά πριν φύγεις και τι πρόστιμα γλιτώνεις.", icon: "car", category: "Συντήρηση", published: "2026-12-13", updated: "2026-12-13", minutes: 4 },
  { slug: "teli-kykloforias-2027", title: "Τέλη κυκλοφορίας 2027", desc: "Πόσα πληρώνεις, μέχρι πότε, πώς πληρώνεις και τι πρόστιμα έχει η καθυστέρηση. Με υπολογιστή.", icon: "receipt", category: "Προθεσμίες", published: "2026-12-09", updated: "2026-12-09", minutes: 5 },
];

/** Topics coming next (shown as «Σύντομα» on the index). Move a topic into GUIDES when its page is published. */
export const UPCOMING: { title: string; category: Guide["category"]; icon: IconName }[] = [
  { title: "Πότε λήγει το ΚΤΕΟ και τι ελέγχεται", category: "Προθεσμίες", icon: "badge" },
  { title: "Ανανέωση ασφάλειας: τι κοιτάς πριν πληρώσεις", category: "Προθεσμίες", icon: "shield" },
  { title: "Πόσο κοστίζει ένα service ανά κατηγορία αυτοκινήτου", category: "Κόστη", icon: "euro" },
  { title: "Κάρτα καυσαερίων: πότε και πόσο", category: "Κόστη", icon: "spark" },
  { title: "Λάστιχα χειμώνα: πίεση, φθορά και πότε αλλάζουν", category: "Συντήρηση", icon: "tyre" },
];

export const guide = (slug: string) => GUIDES.find((g) => g.slug === slug)!;
export const coverOf = (g: Guide) => `/chrisima/${g.slug}.jpg`;
/** Other guides, same category first. */
export const related = (g: Guide, n = 3) => GUIDES.filter((x) => x.slug !== g.slug).sort((a, b) => Number(b.category === g.category) - Number(a.category === g.category)).slice(0, n);
