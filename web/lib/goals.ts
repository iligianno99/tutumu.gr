// Monthly goals shown on the admin home («Στόχοι μήνα»). Same goals as Project management →
// «Υποθέσεις και στόχοι» (group «Στόχοι <μήνας>»): add next month's set here and there together.
// `base` is the value when the month's goals were set, for the pace line («πού έπρεπε να είμαστε σήμερα»).

export type GoalKey = "drivers" | "car_pct" | "biz_active" | "biz_invite5" | "leads_contacted" | "ret_pct" | "bookings" | "paying";

import type { IconName } from "@/components/Icon";

/** `hue`: the goal's own colour (icon tile, and the bar before the month starts), one of the `.mg-h*` classes in admin.css. */
export type Goal = { key: GoalKey; label: string; target: number; base: number; pct?: boolean; href: string; note?: string; icon: IconName; hue: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 };
export type GoalSet = { month: string; title: string; goals: Goal[] };

export const GOAL_SETS: GoalSet[] = [
  {
    month: "2027-01", title: "Ιανουάριος 2027",
    goals: [
      { key: "drivers", label: "Οδηγοί", target: 150, base: 36, href: "/diaxeirisi/xristes?rolos=owner", icon: "users", hue: 1 },
      { key: "biz_active", label: "Ενεργές επιχειρήσεις", target: 20, base: 6, href: "/diaxeirisi/epixeiriseis", icon: "store", hue: 2 },
      { key: "biz_invite5", label: "Επιχειρήσεις με 5+ προσκλήσεις", target: 10, base: 0, href: "/diaxeirisi/epixeiriseis", note: "Στήνουμε μαζί τους τους πρώτους 10 πελάτες", icon: "userplus", hue: 3 },
      { key: "leads_contacted", label: "Leads σε επικοινωνία", target: 200, base: 7, href: "/diaxeirisi/leads?v=simera", note: "1 ώρα και 10 επαφές τη μέρα", icon: "phone", hue: 4 },
      { key: "car_pct", label: "Οδηγοί με αυτοκίνητο", target: 90, base: 78, pct: true, href: "/diaxeirisi/xristes?rolos=owner&aut=oxi", icon: "car", hue: 5 },
      { key: "ret_pct", label: "Ξαναμπαίνουν μετά από 7+ μέρες", target: 35, base: 16, pct: true, href: "/diaxeirisi/statistika#epistrofi", icon: "redo", hue: 6 },
      { key: "bookings", label: "Ραντεβού τον μήνα", target: 40, base: 0, href: "/diaxeirisi/statistika", note: "Ακυρώσεις κάτω από 25%", icon: "cal", hue: 7 },
      { key: "paying", label: "Επιχειρήσεις που πληρώνουν", target: 1, base: 0, href: "/diaxeirisi/leads", icon: "euro", hue: 8 },
    ],
  },
];

/** The set for this month (Athens date `today`), else the next one, else the latest. */
export function currentGoals(today: string): GoalSet | null {
  const m = today.slice(0, 7);
  return GOAL_SETS.find((s) => s.month === m) ?? GOAL_SETS.find((s) => s.month > m) ?? GOAL_SETS[GOAL_SETS.length - 1] ?? null;
}

/** First and last day of a YYYY-MM month. */
export function monthRange(month: string): [string, string] {
  const [y, mo] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return [`${month}-01`, `${month}-${String(last).padStart(2, "0")}`];
}

/** Share of the month gone by on `today` (0 before it starts, 1 after it ends). */
export function monthElapsed(month: string, today: string): number {
  const [from, to] = monthRange(month);
  if (today < from) return 0;
  if (today >= to) return 1;
  const days = Number(to.slice(8)), d = Number(today.slice(8));
  return d / days;
}
