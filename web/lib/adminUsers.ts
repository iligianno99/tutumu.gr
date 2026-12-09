// Admin users: row type from admin_users() and the filters shared by the list and bulk messages.
export type AdminUser = {
  id: string; name: string | null; email: string | null; phone: string | null; role: string;
  created_at: string; last_sign_in_at: string | null; logins: number; cars: number; jobs: number; bookings: number;
  business: string | null; business_status: string | null; business_slug: string | null; test: boolean; news_opt_out: boolean;
};

export const ROLES: [string, string][] = [["", "Όλοι"], ["owner", "Οδηγοί"], ["business", "Επιχειρήσεις"], ["admin", "Διαχειριστές"]];
export const ROLE_L: Record<string, string> = { owner: "Οδηγός", business: "Επιχείρηση", admin: "Διαχειριστής" };

const DAY = 86_400_000;
const ago = (s: string | null) => (s ? (Date.now() - new Date(s).getTime()) / DAY : Infinity);

// Groups to target. `roles` limits where the chip is shown.
export const GROUPS: { k: string; l: string; roles: string[]; f: (u: AdminUser) => boolean }[] = [
  { k: "neoi", l: "Νέοι (7 ημέρες)", roles: ["", "owner", "business"], f: (u) => ago(u.created_at) <= 7 },
  { k: "anenergoi", l: "Χωρίς σύνδεση 30+ ημέρες", roles: ["", "owner", "business"], f: (u) => ago(u.last_sign_in_at) > 30 },
  { k: "xoris-autokinito", l: "Χωρίς αυτοκίνητο", roles: ["", "owner"], f: (u) => u.role === "owner" && u.cars === 0 },
  { k: "xoris-ergasia", l: "Με αυτοκίνητο, χωρίς εργασία", roles: ["", "owner"], f: (u) => u.role === "owner" && u.cars > 0 && u.jobs === 0 },
  { k: "xoris-rantevou", l: "Χωρίς ραντεβού", roles: ["", "owner", "business"], f: (u) => u.role !== "admin" && u.bookings === 0 },
  { k: "pros-egkrisi", l: "Σελίδα προς έγκριση", roles: ["", "business"], f: (u) => u.business_status === "pending" },
  { k: "energes", l: "Ενεργή σελίδα", roles: ["", "business"], f: (u) => u.business_status === "active" },
];

export type UserFilter = { q: string; role: string; group: string; test: boolean };

export function readFilter(sp: { q?: string; rolos?: string; omada?: string; test?: string }): UserFilter {
  const role = ROLES.some(([k]) => k === sp.rolos) ? sp.rolos! : "";
  const group = GROUPS.some((g) => g.k === sp.omada && g.roles.includes(role)) ? sp.omada! : "";
  return { q: (sp.q ?? "").trim().toLowerCase().slice(0, 100), role, group, test: sp.test === "1" };
}

export function applyFilter(all: AdminUser[], f: UserFilter) {
  const g = GROUPS.find((x) => x.k === f.group);
  return all.filter((u) =>
    (f.test || !u.test) && (!f.role || u.role === f.role) && (!g || g.f(u)) &&
    (!f.q || [u.name, u.email, u.phone, u.business].some((v) => v?.toLowerCase().includes(f.q))));
}

export function filterQuery(f: UserFilter, o: Record<string, string> = {}) {
  const p = new URLSearchParams({ ...(f.q ? { q: f.q } : {}), ...(f.role ? { rolos: f.role } : {}), ...(f.group ? { omada: f.group } : {}), ...(f.test ? { test: "1" } : {}), ...o });
  for (const [k, v] of [...p]) if (!v) p.delete(k);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export function describe(f: UserFilter) {
  const parts = [ROLES.find(([k]) => k === f.role)?.[1] ?? "Όλοι"];
  const g = GROUPS.find((x) => x.k === f.group);
  if (g) parts.push(g.l.toLowerCase());
  if (f.q) parts.push(`αναζήτηση «${f.q}»`);
  if (f.test) parts.push("με δοκιμαστικούς");
  return parts.join(" · ");
}

// Pages a message can link to, per role.
export const MSG_LINKS: Record<string, [string, string][]> = {
  owner: [["", "Χωρίς σύνδεσμο"], ["/garage", "Γκαράζ"], ["/garage/new", "Νέο αυτοκίνητο"], ["/epixeiriseis", "Επιχειρήσεις"], ["/rantevou", "Ραντεβού"], ["/logariasmos", "Λογαριασμός"]],
  business: [["", "Χωρίς σύνδεσμο"], ["/epixeirisi", "Πίνακας"], ["/epixeirisi/stoixeia", "Στοιχεία σελίδας"], ["/epixeirisi/fotografies", "Φωτογραφίες"], ["/epixeirisi/orario", "Ωράριο"], ["/logariasmos", "Λογαριασμός"]],
  "": [["", "Χωρίς σύνδεσμο"], ["/logariasmos", "Λογαριασμός"], ["/eidopoiiseis", "Ειδοποιήσεις"], ["/epixeiriseis", "Επιχειρήσεις"]],
};
