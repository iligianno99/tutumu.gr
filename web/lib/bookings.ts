// Bookings and reviews: statuses, free time slots, Athens local times, stars. Client-safe.
import type { Business, TimeWindow } from "@/lib/biz";
import { dayRanges, isOpenDay } from "@/lib/biz";
import { today } from "@/lib/cars";

export type BookingStatus = "requested" | "approved" | "completed" | "cancelled" | "no_show";
export const STATUS: Record<BookingStatus, { label: string; tone: string }> = {
  requested: { label: "Περιμένει επιβεβαίωση", tone: "wait" },
  approved: { label: "Επιβεβαιώθηκε", tone: "ok" },
  completed: { label: "Ολοκληρώθηκε", tone: "done" },
  cancelled: { label: "Ακυρώθηκε", tone: "off" },
  no_show: { label: "Δεν προσήλθε", tone: "warn" },
};
// «Έτοιμο για παραλαβή» (bookings.ready_at, migration 104) is an approved booking the business marked ready:
// the driver was told to pick up the car. Not a status of its own; show it with statusOf().
export const READY = { label: "Έτοιμο για παραλαβή", tone: "ready" };
export const statusOf = (b: { status: BookingStatus; ready_at?: string | null }) => (b.status === "approved" && b.ready_at ? READY : STATUS[b.status]);
// The business can mark it once the booking has started, for a car brought to it (not a service at the customer's place).
export const canReady = (b: { status: BookingStatus; ready_at?: string | null; starts_at: string; address?: string | null }, now = new Date().toISOString()) =>
  b.status === "approved" && !b.ready_at && !b.address && b.starts_at <= now;

export type Review = {
  id: string; business_id: string; activity_id: string; author_name: string; quality: number; service: number; value: number;
  comment: string; reply: string; replied_at: string | null; created_at: string;
};
export const REVIEW_COLS = "id, business_id, activity_id, author_name, quality, service, value, comment, reply, replied_at, created_at";
export const CRITERIA: [keyof Pick<Review, "quality" | "service" | "value">, string][] = [["quality", "Ποιότητα εργασίας"], ["service", "Εξυπηρέτηση"], ["value", "Σχέση ποιότητας/τιμής"]];
export const avg = (r: Pick<Review, "quality" | "service" | "value">) => Math.round(((r.quality + r.service + r.value) / 3) * 10) / 10;
export const stars1 = (n: number) => n.toLocaleString("el-GR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// ---------- Athens local time ----------
const FMT = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
// A timestamp as the local Greek date (YYYY-MM-DD) and minutes after midnight.
export function athens(ts: string | Date) {
  const p = Object.fromEntries(FMT.formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
  return { ymd: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
export const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const minText = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const WD = ["Κυριακή", "Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο"];
const WD_SHORT = ["Κυρ", "Δευ", "Τρί", "Τετ", "Πέμ", "Παρ", "Σάβ"];
const MON = ["Ιαν", "Φεβ", "Μαρ", "Απρ", "Μαΐ", "Ιουν", "Ιουλ", "Αυγ", "Σεπ", "Οκτ", "Νοε", "Δεκ"];
export const dow = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
export const dayShort = (ymd: string) => WD_SHORT[dow(ymd)];
// "Τετάρτη 9 Δεκεμβρίου"
export const dayLong = (ymd: string) => new Intl.DateTimeFormat("el-GR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`));
export const dayNum = (ymd: string) => `${Number(ymd.slice(8))} ${MON[Number(ymd.slice(5, 7)) - 1]}`;
// "Τρίτη 10/12 στις 09:30"
export function whenText(ts: string) {
  const a = athens(ts);
  const t = today();
  const rel = a.ymd === t ? "Σήμερα" : a.ymd === addDays(t, 1) ? "Αύριο" : WD[dow(a.ymd)];
  return `${rel} ${a.ymd.slice(8)}/${a.ymd.slice(5, 7)} στις ${minText(a.min)}`;
}
// A booking's time: "Τρίτη 10/12 στις 09:30 – 10:30", or with a time window "Τρίτη 10/12 · Πρωί 08:00–12:00".
export function bookingWhen(b: { starts_at: string; ends_at: string; slot_label?: string | null }, withEnd = false) {
  const s = athens(b.starts_at), e = athens(b.ends_at);
  if (b.slot_label) return `${whenText(b.starts_at).replace(/ στις .*$/, "")} · ${b.slot_label} ${minText(s.min)}–${minText(e.min)}`;
  return withEnd ? `${whenText(b.starts_at)} – ${minText(e.min)}` : whenText(b.starts_at);
}
export function addDays(ymd: string, n: number) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); // UTC date maths only
}

// ---------- free slots ----------
export type Busy = { d: string; s: number; e: number }; // local date, start and end in minutes
type Hours = Pick<Business, "open_days" | "open_time" | "close_time" | "week_hours" | "closed_dates" | "capacity">;

// Time windows on a day with whether each still has room. Today only windows that have not started.
export function dayWindows(windows: TimeWindow[], ymd: string, busy: Busy[], now: { ymd: string; min: number }) {
  return windows.map((w) => {
    const s = toMin(w.start), e = toMin(w.end);
    const past = ymd < now.ymd || (ymd === now.ymd && s <= now.min);
    const n = busy.filter((x) => x.d === ymd && x.s < e && x.e > s).length;
    return { ...w, s, e, free: !past && n < w.cars, past };
  }).filter((w) => !w.past);
}

// The next `n` days the business is open.
export function bookDays(b: Hours, n = 14) {
  const out: string[] = [];
  const t = today();
  for (let i = 0; i < 60 && out.length < n; i++) {
    const d = addDays(t, i);
    if (isOpenDay(b, dow(d)) && !(b.closed_dates ?? []).includes(d)) out.push(d);
  }
  return out;
}

// Start times on a day, every 30 minutes, for a job of `dur` minutes. Today starts at least an hour from now.
export function daySlots(b: Hours, ymd: string, dur: number, busy: Busy[], now: { ymd: string; min: number }) {
  const out: { t: number; free: boolean }[] = [];
  // Each range of the day on its own (e.g. 09:00–14:00 and 17:00–21:00): a job must fit inside one.
  for (const [rs, re] of dayRanges(b, dow(ymd))) {
    const open = toMin(rs), close = toMin(re);
    for (let t = open; t + dur <= close; t += 30) {
      if (ymd < now.ymd || (ymd === now.ymd && t < now.min + 60)) continue;
      const n = busy.filter((x) => x.d === ymd && x.s < t + dur && x.e > t).length;
      out.push({ t, free: n < b.capacity });
    }
  }
  return out;
}

// Driver reliability, from driver_trust() (counts over all businesses). Shown to businesses next to a customer.
export type Trust = {
  owner_id: string; booked: number; completed: number; no_show: number; driver_cancel: number; late_cancel: number; biz_cancel: number; upcoming: number; since: string | null;
  // Ratings by businesses (customer_rating_summary): averages over all businesses, null under 3 ratings.
  rated?: number; communication?: number | null; payment?: number | null;
};
// What a business rates in a customer, the mirror of the driver's review CRITERIA; «Συνέπεια» comes from the bookings.
export const CUSTOMER_CRITERIA: ["communication" | "payment", string][] = [["communication", "Συνεννόηση"], ["payment", "Πληρωμή"]];
export const RATING_MIN = 3; // ratings needed before averages show (keep in step with customer_rating_summary)
export const TRUST_MIN = 3; // bookings the driver was responsible for before any verdict
export function trustLevel(t: Trust): { tone: "new" | "ok" | "mid" | "bad"; label: string } {
  // What the driver was responsible for; a late cancel (under 24 hours, his own booking) weighs half a no-show.
  if (t.completed + t.no_show + t.late_cancel < TRUST_MIN) return { tone: "new", label: "Νέος πελάτης" };
  const r = t.completed / (t.completed + t.no_show + t.late_cancel * 0.5);
  if (r >= 0.85) return { tone: "ok", label: "Αξιόπιστος" };
  if (r >= 0.6) return { tone: "mid", label: "Κάποιες ακυρώσεις ή απουσίες" };
  return { tone: "bad", label: t.no_show > t.late_cancel ? "Συχνά δεν έρχεται" : "Ακυρώνει την τελευταία μέρα" };
}
