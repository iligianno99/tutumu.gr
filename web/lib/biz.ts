// Businesses: types, slugs, opening hours and photo URLs. Shared by the business area and the public pages.

export const BIZ_TYPES = [
  { name: "Γενικό συνεργείο", slug: "synergeio", plural: "Συνεργεία", icon: "wrench" },
  { name: "Ηλεκτρολογείο", slug: "ilektrologeio", plural: "Ηλεκτρολογεία", icon: "spark" },
  { name: "Ελαστικά", slug: "elastika", plural: "Ελαστικά", icon: "tyre" },
  { name: "Φανοποιείο", slug: "fanopoieio", plural: "Φανοποιεία", icon: "car" },
  { name: "Car detailing", slug: "detailing", plural: "Car detailing", icon: "star" },
  { name: "Πλυντήριο", slug: "plyntirio", plural: "Πλυντήρια", icon: "drop" },
  { name: "Ηχοσυστήματα", slug: "ichosystimata", plural: "Ηχοσυστήματα", icon: "speaker" },
  { name: "Ενοικίαση αυτοκινήτων", slug: "enoikiasi", plural: "Ενοικιάσεις αυτοκινήτων", icon: "key" },
] as const;
export type BizType = (typeof BIZ_TYPES)[number];
export const typeBySlug = (s: string) => BIZ_TYPES.find((t) => t.slug === s);
export const typeByName = (n: string) => BIZ_TYPES.find((t) => t.name === n);

// Same rules as public.slugify() in the database (Greek → Latin, lower case, dashes).
export function slugify(t: string) {
  const s = t.toLowerCase().normalize("NFC")
    .replace(/ου|ού/g, "ou").replace(/θ/g, "th").replace(/ψ/g, "ps").replace(/χ/g, "ch").replace(/ξ/g, "x");
  const from = "αάβγδεέζηήιίϊΐκλμνοόπρσςτυύϋΰφωώ", to = "aavgdeeziiiiiiklmnooprsstyyyyfoo";
  return [...s].map((c) => { const i = from.indexOf(c); return i >= 0 ? to[i] : c; }).join("")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export type BookingMode = "slots" | "windows" | "none";
export type TimeWindow = { label: string; start: string; end: string; cars: number };
export const BOOKING_MODES: [BookingMode, string, string][] = [
  ["slots", "Ραντεβού σε ώρα", "Ο οδηγός διαλέγει υπηρεσία και ακριβή ώρα, π.χ. 09:30."],
  ["windows", "Ραντεβού σε χρονικό παράθυρο", "Ο οδηγός διαλέγει μέρα και παράθυρο, π.χ. Πρωί 08:00–12:00. Τα παράθυρα τα ορίζεις εσύ."],
  ["none", "Χωρίς ραντεβού", "Δεν κλείνονται ραντεβού online. Οι οδηγοί σε καλούν ή σου στέλνουν μήνυμα."],
];
// Opening hours per weekday (0 = Sunday): sorted [open, close] "HH:MM" ranges, e.g. {"2": [["09:00","14:00"],["17:00","21:00"]]}.
export type WeekHours = Record<string, [string, string][]>;
export type Business = {
  id: string; owner_id: string; slug: string; name: string; types: string[]; brands: string[]; description: string;
  address: string; area: string; phone: string; mobile: string; viber: boolean; whatsapp: boolean; email: string;
  website: string; facebook: string; instagram: string; tiktok: string; lat: number | null; lng: number | null; logo_path: string | null; cover_path: string | null; color: string;
  status: "pending" | "active" | "rejected"; open_days: number[]; open_time: string; close_time: string; week_hours: WeekHours; capacity: number;
  closed_dates: string[]; booking_mode: BookingMode; booking_windows: TimeWindow[]; stats: Record<string, number>; created_at: string; rating: number; review_count: number;
};
export type Service = { id: string; business_id: string; name: string; kind: string; duration_min: number; price: number; at_customer: boolean; position: number };

export const BIZ_COLS = "id, owner_id, slug, name, types, brands, description, address, area, phone, mobile, viber, whatsapp, email, website, facebook, instagram, tiktok, lat, lng, logo_path, cover_path, color, status, open_days, open_time, close_time, week_hours, capacity, closed_dates, booking_mode, booking_windows, stats, created_at, rating, review_count";
export const CARD_COLS = "id, slug, name, types, brands, description, area, address, lat, lng, logo_path, cover_path, color, open_days, open_time, close_time, week_hours, rating, review_count";

const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Business photos live in the public bucket, so a plain URL works (no signing).
export const bizImg = (path: string | null | undefined) => (path ? `${BASE}/storage/v1/object/public/business-media/${path}` : "");

export const DAYS = ["Κυριακή", "Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο"];
export const DAYS_SHORT = ["Κυρ", "Δευ", "Τρί", "Τετ", "Πέμ", "Παρ", "Σάβ"];
export const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first
export const hm = (t: string) => t.slice(0, 5);

type HoursOf = Pick<Business, "open_days" | "open_time" | "close_time"> & { week_hours?: WeekHours | null };
// The ranges of one weekday (older rows without week_hours: the single open/close range).
export function dayRanges(b: HoursOf, d: number): [string, string][] {
  if (b.week_hours) return (b.week_hours[String(d)] ?? []).map(([s, e]) => [hm(s), hm(e)]);
  return b.open_days.includes(d) ? [[hm(b.open_time), hm(b.close_time)]] : [];
}
export const rangesText = (r: [string, string][]) => (r.length ? r.map(([s, e]) => `${s}–${e}`).join(", ") : "Κλειστά");
export const isOpenDay = (b: HoursOf, d: number) => dayRanges(b, d).length > 0;

// "Δευ–Παρ 08:00–17:00 · Σάβ 09:00–14:00" style summary: consecutive days with the same hours are grouped.
export function hoursText(b: HoursOf) {
  const runs: { days: number[]; t: string }[] = [];
  for (const d of WEEK) {
    const r = dayRanges(b, d);
    if (!r.length) continue;
    const t = rangesText(r), last = runs[runs.length - 1];
    if (last && last.t === t && WEEK.indexOf(d) === WEEK.indexOf(last.days[last.days.length - 1]) + 1) last.days.push(d);
    else runs.push({ days: [d], t });
  }
  if (!runs.length) return "Κλειστά";
  return runs.map(({ days, t }) => `${days.length > 2 ? `${DAYS_SHORT[days[0]]}–${DAYS_SHORT[days[days.length - 1]]}` : days.map((d) => DAYS_SHORT[d]).join(", ")} ${t}`).join(" · ");
}

// Open right now (Athens time)?
export function openNow(b: HoursOf & Pick<Business, "closed_dates">) {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Athens" }));
  const ymd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  if ((b.closed_dates ?? []).includes(ymd)) return false;
  const t = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return dayRanges(b, now.getDay()).some(([s, e]) => t >= s && t < e);
}

// What the business still needs for a good page (shown as a checklist on its dashboard).
export function bizChecklist(b: Business, photos: number, services: number) {
  return [
    { key: "desc", label: "Περιγραφή της επιχείρησης", done: b.description.trim().length >= 40, href: "/epixeirisi/stoixeia#perigrafi" },
    { key: "contact", label: "Τηλέφωνο και διεύθυνση", done: !!(b.mobile || b.phone) && !!b.address, href: "/epixeirisi/stoixeia#epikoinonia" },
    { key: "logo", label: "Λογότυπο", done: !!b.logo_path, href: "/epixeirisi/fotografies" },
    { key: "cover", label: "Φωτογραφία εξωφύλλου", done: !!b.cover_path, href: "/epixeirisi/fotografies" },
    { key: "gallery", label: "Τουλάχιστον 3 φωτογραφίες", done: photos >= 3, href: "/epixeirisi/fotografies" },
    { key: "services", label: "Υπηρεσίες με τιμές", done: services > 0, href: "/epixeirisi/ypiresies" },
    { key: "hours", label: "Ωράριο", done: b.open_days.length > 0, href: "/epixeirisi/orario" },
  ];
}

// Phone numbers as links: Greek numbers get +30.
export const intl = (n: string) => { const d = n.replace(/\D/g, ""); return d.startsWith("30") ? d : d.length === 10 ? "30" + d : d; };
export const mapsUrl = (b: Pick<Business, "name" | "address">) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name}, ${b.address}`)}`;
export const withHttp = (u: string) => (!u ? "" : /^https?:\/\//i.test(u) ? u : `https://${u}`);
export const durText = (m: number) => (m < 60 ? `${m}′` : m % 60 ? `${Math.floor(m / 60)} ώρ. ${m % 60}′` : `${m / 60} ${m === 60 ? "ώρα" : "ώρες"}`);

/** A real place name only: letters, spaces, dots, dashes and apostrophes; no email, phone or link (owner 31/12/2026). */
export const AREA_PATTERN = "[A-Za-zΑ-Ωα-ωΆ-Ώά-ώϊϋΐΰΪΫ .'’\\-]{2,60}";
export function validArea(s: string) {
  const v = s.trim();
  return v.length >= 2 && v.length <= 60 && /^[A-Za-zΑ-Ωα-ωΆ-Ώά-ώϊϋΐΰΪΫ .'’-]+$/.test(v) && /[A-Za-zΑ-Ωα-ωΆ-Ώά-ώ]{2}/.test(v);
}
