// Public guides for drivers («Χρήσιμα»): one entry per page under /chrisima. New guides go here and into the sitemap automatically.
import type { IconName } from "@/components/Icon";

export type Guide = { slug: string; title: string; desc: string; icon: IconName; updated: string };

export const GUIDES: Guide[] = [
  { slug: "teli-kykloforias-2027", title: "Τέλη κυκλοφορίας 2027", desc: "Πόσα πληρώνεις, μέχρι πότε, πώς πληρώνεις και τι πρόστιμα έχει η καθυστέρηση. Με υπολογιστή.", icon: "receipt", updated: "2026-12-09" },
];
