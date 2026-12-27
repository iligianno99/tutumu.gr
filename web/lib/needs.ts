import type { IconName } from "@/components/Icon";

// Need tags for targeting (migration 117: need_rows()). Dates within a month or up to 3 months late; detailing = 2+ in 6 months.
export const NEEDS: { k: string; l: string; short: string; icon: IconName }[] = [
  { k: "service", l: "Θέλουν service (μέσα στον μήνα)", short: "Service σε 1 μήνα", icon: "wrench" },
  { k: "kteo", l: "Θέλουν ΚΤΕΟ (μέσα στον μήνα)", short: "ΚΤΕΟ σε 1 μήνα", icon: "badge" },
  { k: "tyres", l: "Έλεγχος ελαστικών (μέσα στον μήνα)", short: "Ελαστικά σε 1 μήνα", icon: "tyre" },
  { k: "detailing", l: "Τακτικό detailing / πλύσιμο", short: "Τακτικό detailing", icon: "star" },
];
export const NEED_OF: Record<string, (typeof NEEDS)[number]> = Object.fromEntries(NEEDS.map((n) => [n.k, n]));
