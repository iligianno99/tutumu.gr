// Admin users: row type from admin_users() and the filters shared by the list and bulk messages.
export type AdminUser = {
  id: string; name: string | null; email: string | null; phone: string | null; role: string;
  created_at: string; last_sign_in_at: string | null; logins: number; cars: number; jobs: number; bookings: number;
  business: string | null; business_status: string | null; business_slug: string | null; test: boolean; news_opt_out: boolean;
  has_kteo: boolean; has_insurance: boolean; dues: number; onboarding: number;
  biz_hours: boolean; biz_online: boolean; biz_photos: number; biz_services: number; biz_complete: number;
};

export const ROLES: [string, string][] = [["", "Όλοι"], ["owner", "Οδηγοί"], ["business", "Επιχειρήσεις"], ["admin", "Διαχειριστές"]];
export const ROLE_L: Record<string, string> = { owner: "Οδηγός", business: "Επιχείρηση", admin: "Διαχειριστής" };

const DAY = 86_400_000;
const ago = (s: string | null) => (s ? (Date.now() - new Date(s).getTime()) / DAY : Infinity);

export const DAYS_OPTS: [string, string][] = [["7", "7 ημέρες"], ["30", "30 ημέρες"], ["90", "90 ημέρες"]];
export const PCT_OPTS: [string, string][] = [["", "Όλα"], ["0-24", "0–24%"], ["25-49", "25–49%"], ["50-74", "50–74%"], ["75-99", "75–99%"], ["100", "100%"], ["lt100", "Κάτω από 100%"]];
const inPct = (v: number, r: string) => r === "lt100" ? v < 100 : r === "100" ? v >= 100 : (([a, b]) => v >= a && v <= b)(r.split("-").map(Number));

type Scope = "all" | "owner" | "business";
// Yes/No filters. `f` is the "Ναι" test.
export const YN: { k: string; l: string; lr?: Record<string, string>; scope: Scope; f: (u: AdminUser, days: number) => boolean }[] = [
  { k: "syn", l: "Συνδέθηκε τις τελευταίες {d}", scope: "all", f: (u, d) => ago(u.last_sign_in_at) <= d },
  { k: "neos", l: "Γράφτηκε τις τελευταίες {d}", scope: "all", f: (u, d) => ago(u.created_at) <= d },
  { k: "aut", l: "Έχει αυτοκίνητο", scope: "owner", f: (u) => u.cars > 0 },
  { k: "kteo", l: "Έχει βάλει ΚΤΕΟ", scope: "owner", f: (u) => u.has_kteo },
  { k: "asf", l: "Έχει βάλει ασφάλεια", scope: "owner", f: (u) => u.has_insurance },
  { k: "erg", l: "Έχει εργασία στο βιβλίο service", scope: "owner", f: (u) => u.jobs > 0 },
  { k: "sel", l: "Η σελίδα είναι ενεργή", scope: "business", f: (u) => u.business_status === "active" },
  { k: "wra", l: "Έχει ορίσει ωράριο", scope: "business", f: (u) => u.biz_hours },
  { k: "onl", l: "Δέχεται ραντεβού online", scope: "business", f: (u) => u.biz_online },
  { k: "foto", l: "Έχει 3+ φωτογραφίες", scope: "business", f: (u) => u.biz_photos >= 3 },
  { k: "ypi", l: "Έχει υπηρεσίες με τιμές", scope: "business", f: (u) => u.biz_services > 0 },
  { k: "rnt", l: "Έχει ραντεβού", lr: { business: "Έχει δεχτεί ραντεβού", owner: "Έχει κλείσει ραντεβού" }, scope: "all", f: (u) => u.bookings > 0 },
];
export const PCT: { k: string; l: string; scope: Scope; v: (u: AdminUser) => number }[] = [
  { k: "onb", l: "Συμπλήρωση onboarding", scope: "owner", v: (u) => u.onboarding },
  { k: "plir", l: "Συμπλήρωση σελίδας", scope: "business", v: (u) => u.biz_complete },
];

const inScope = (s: Scope, role: string) => s === "all" || s === role;

export type UserFilter = { q: string; role: string; test: boolean; days: number; yn: Record<string, "nai" | "oxi">; pct: Record<string, string>; sel: string[] };
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function readFilter(sp: SP): UserFilter {
  const r = one(sp.rolos);
  const role = ROLES.some(([k]) => k === r) ? r : "";
  const yn: UserFilter["yn"] = {};
  for (const x of YN) { const v = one(sp[x.k]); if (inScope(x.scope, role) && (v === "nai" || v === "oxi")) yn[x.k] = v; }
  const pct: Record<string, string> = {};
  for (const x of PCT) { const v = one(sp[x.k]); if (inScope(x.scope, role) && PCT_OPTS.some(([k]) => k && k === v)) pct[x.k] = v; }
  const d = Number(one(sp.meres));
  const raw = sp.u;
  const sel = [...new Set((Array.isArray(raw) ? raw : raw ? [raw] : []).filter((x) => /^[0-9a-f-]{36}$/i.test(x)))].slice(0, 500);
  return { q: one(sp.q).trim().toLowerCase().slice(0, 100), role, test: one(sp.test) === "1", days: [7, 30, 90].includes(d) ? d : 30, yn, pct, sel };
}

export function applyFilter(all: AdminUser[], f: UserFilter) {
  const sel = f.sel.length ? new Set(f.sel) : null;
  return all.filter((u) =>
    (!sel || sel.has(u.id)) &&
    (f.test || !u.test) && (!f.role || u.role === f.role) &&
    YN.every((x) => !f.yn[x.k] || x.f(u, f.days) === (f.yn[x.k] === "nai")) &&
    PCT.every((x) => !f.pct[x.k] || inPct(x.v(u), f.pct[x.k])) &&
    (!f.q || [u.name, u.email, u.phone, u.business].some((v) => v?.toLowerCase().includes(f.q))));
}

export const activeCount = (f: UserFilter) => Object.keys(f.yn).length + Object.keys(f.pct).length;

// Query string for the filters. `o` overrides; `withSel` keeps the selected users.
export function filterQuery(f: UserFilter, o: Record<string, string> = {}, withSel = false) {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.role) p.set("rolos", f.role);
  if (f.test) p.set("test", "1");
  for (const [k, v] of Object.entries(f.yn)) p.set(k, v);
  for (const [k, v] of Object.entries(f.pct)) p.set(k, v);
  if (activeCount(f) && f.days !== 30) p.set("meres", String(f.days));
  for (const [k, v] of Object.entries(o)) { if (v) p.set(k, v); else p.delete(k); }
  if (withSel) for (const id of f.sel) p.append("u", id);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const ynLabel = (x: { l: string; lr?: Record<string, string> }, days: number, role = "") => (x.lr?.[role] ?? x.l).replace("{d}", `${days} ημέρες`);

export function describe(f: UserFilter) {
  const parts = [ROLES.find(([k]) => k === f.role)?.[1] ?? "Όλοι"];
  for (const x of YN) if (f.yn[x.k]) parts.push(`${ynLabel(x, f.days, f.role)}: ${f.yn[x.k] === "nai" ? "Ναι" : "Όχι"}`);
  for (const x of PCT) if (f.pct[x.k]) parts.push(`${x.l}: ${PCT_OPTS.find(([k]) => k === f.pct[x.k])?.[1]}`);
  if (f.q) parts.push(`αναζήτηση «${f.q}»`);
  if (f.sel.length) parts.push(`${f.sel.length} επιλεγμένοι`);
  if (f.test) parts.push("με δοκιμαστικούς");
  return parts.join(" · ");
}

export const filtersFor = (role: string) => ({ yn: YN.filter((x) => inScope(x.scope, role)), pct: PCT.filter((x) => inScope(x.scope, role)) });

// Pages a message can link to, per role.
export const MSG_LINKS: Record<string, [string, string][]> = {
  owner: [["", "Χωρίς σύνδεσμο"], ["/garage", "Γκαράζ"], ["/garage/new", "Νέο αυτοκίνητο"], ["/epixeiriseis", "Επιχειρήσεις"], ["/rantevou", "Ραντεβού"], ["/logariasmos", "Λογαριασμός"]],
  business: [["", "Χωρίς σύνδεσμο"], ["/epixeirisi", "Πίνακας"], ["/epixeirisi/stoixeia", "Στοιχεία σελίδας"], ["/epixeirisi/fotografies", "Φωτογραφίες"], ["/epixeirisi/ypiresies", "Υπηρεσίες"], ["/epixeirisi/orario", "Ωράριο"], ["/logariasmos", "Λογαριασμός"]],
  "": [["", "Χωρίς σύνδεσμο"], ["/logariasmos", "Λογαριασμός"], ["/eidopoiiseis", "Ειδοποιήσεις"], ["/epixeiriseis", "Επιχειρήσεις"]],
};
