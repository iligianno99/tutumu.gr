// Businesses: types, slugs, opening hours and photo URLs. Shared by the business area and the public pages.

export const BIZ_TYPES = [
  { name: "Γενικό συνεργείο", slug: "synergeio", plural: "Συνεργεία", icon: "wrench" },
  { name: "Ηλεκτρολογείο", slug: "ilektrologeio", plural: "Ηλεκτρολογεία", icon: "spark" },
  { name: "Ελαστικά", slug: "elastika", plural: "Ελαστικά", icon: "tyre" },
  { name: "Φανοποιείο", slug: "fanopoieio", plural: "Φανοποιεία", icon: "car" },
  { name: "Car detailing", slug: "detailing", plural: "Car detailing", icon: "star" },
  { name: "Πλυντήριο", slug: "plyntirio", plural: "Πλυντήρια", icon: "drop" },
  { name: "Ηχοσυστήματα", slug: "ichosystimata", plural: "Ηχοσυστήματα", icon: "speaker" },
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
export type Business = {
  id: string; owner_id: string; slug: string; name: string; types: string[]; brands: string[]; description: string;
  address: string; area: string; phone: string; mobile: string; viber: boolean; whatsapp: boolean; email: string;
  website: string; facebook: string; instagram: string; logo_path: string | null; cover_path: string | null; color: string;
  status: "pending" | "active" | "rejected"; open_days: number[]; open_time: string; close_time: string; capacity: number;
  closed_dates: string[]; booking_mode: BookingMode; booking_windows: TimeWindow[]; stats: Record<string, number>; created_at: string; rating: number; review_count: number;
};
export type Service = { id: string; business_id: string; name: string; kind: string; duration_min: number; price: number; at_customer: boolean; position: number };

export const BIZ_COLS = "id, owner_id, slug, name, types, brands, description, address, area, phone, mobile, viber, whatsapp, email, website, facebook, instagram, logo_path, cover_path, color, status, open_days, open_time, close_time, capacity, closed_dates, booking_mode, booking_windows, stats, created_at, rating, review_count";
export const CARD_COLS = "id, slug, name, types, brands, description, area, address, logo_path, cover_path, color, open_days, open_time, close_time, rating, review_count";

const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Business photos live in the public bucket, so a plain URL works (no signing).
export const bizImg = (path: string | null | undefined) => (path ? `${BASE}/storage/v1/object/public/business-media/${path}` : "");

export const DAYS = ["Κυριακή", "Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο"];
export const DAYS_SHORT = ["Κυρ", "Δευ", "Τρί", "Τετ", "Πέμ", "Παρ", "Σάβ"];
export const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first
export const hm = (t: string) => t.slice(0, 5);

// "Δευ–Παρ 08:00–17:00" style summary.
export function hoursText(b: Pick<Business, "open_days" | "open_time" | "close_time">) {
  const days = WEEK.filter((d) => b.open_days.includes(d));
  if (!days.length) return "Κλειστά";
  const runs: number[][] = [];
  for (const d of days) {
    const last = runs[runs.length - 1];
    if (last && WEEK.indexOf(d) === WEEK.indexOf(last[last.length - 1]) + 1) last.push(d); else runs.push([d]);
  }
  const txt = runs.map((r) => (r.length > 2 ? `${DAYS_SHORT[r[0]]}–${DAYS_SHORT[r[r.length - 1]]}` : r.map((d) => DAYS_SHORT[d]).join(", "))).join(", ");
  return `${txt} ${hm(b.open_time)}–${hm(b.close_time)}`;
}

// Open right now (Athens time)?
export function openNow(b: Pick<Business, "open_days" | "open_time" | "close_time" | "closed_dates">) {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Athens" }));
  const ymd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  if ((b.closed_dates ?? []).includes(ymd) || !b.open_days.includes(now.getDay())) return false;
  const t = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return t >= hm(b.open_time) && t < hm(b.close_time);
}

// What the business still needs for a good page (shown as a checklist on its dashboard).
export function bizChecklist(b: Business, photos: number, services: number) {
  return [
    { key: "desc", label: "Περιγραφή της επιχείρησης", done: b.description.trim().length >= 40, href: "/epixeirisi/stoixeia#perigrafi" },
    { key: "contact", label: "Τηλέφωνο και διεύθυνση", done: !!(b.mobile || b.phone) && !!b.address, href: "/epixeirisi/stoixeia#epikoinonia" },
    { key: "logo", label: "Λογότυπο", done: !!b.logo_path, href: "/epixeirisi/fotografies" },
    { key: "cover", label: "Φωτογραφία εξωφύλλου", done: !!b.cover_path, href: "/epixeirisi/fotografies" },
    { key: "gallery", label: "Τουλάχιστον 3 φωτογραφίες του χώρου", done: photos >= 3, href: "/epixeirisi/fotografies" },
    { key: "services", label: "Υπηρεσίες με τιμές", done: services > 0, href: "/epixeirisi/ypiresies" },
    { key: "hours", label: "Ωράριο", done: b.open_days.length > 0, href: "/epixeirisi/orario" },
  ];
}

// Phone numbers as links: Greek numbers get +30.
export const intl = (n: string) => { const d = n.replace(/\D/g, ""); return d.startsWith("30") ? d : d.length === 10 ? "30" + d : d; };
export const mapsUrl = (b: Pick<Business, "name" | "address">) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name}, ${b.address}`)}`;
export const withHttp = (u: string) => (!u ? "" : /^https?:\/\//i.test(u) ? u : `https://${u}`);
export const durText = (m: number) => (m < 60 ? `${m}′` : m % 60 ? `${Math.floor(m / 60)} ώρ. ${m % 60}′` : `${m / 60} ${m === 60 ? "ώρα" : "ώρες"}`);
