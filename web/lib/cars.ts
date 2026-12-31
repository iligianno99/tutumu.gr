import type { IconName } from "@/components/Icon";
// Cars, due dates and the gamified "car profile" score.

export type Car = {
  id: string; brand: string; model: string; year: number | null; plate: string; color: string;
  fuel: string; km: number; vin: string; created_at: string;
  oil: string; tyres: string; tyre_front: string; tyre_rear: string; insurance_no: string;
  cc?: number | null; hp?: number | null; service_every_km?: number;
};
export type Due = { car_id: string; kind: string; due_on: string };
export type Job = {
  id: string; car_id: string; kind: string; title: string; done_on: string; km: number; cost: number;
  owner_comment: string; business_comment: string; business_id: string | null; created_by: string | null; important: boolean;
  next_months?: number | null; keep_due?: string[];
  reviewed?: boolean; businesses?: { name: string; slug: string } | null;
};

export const BRANDS = ["Toyota", "Volkswagen", "Peugeot", "Hyundai", "Fiat", "Opel", "Nissan", "Renault", "Kia", "Citroën", "Suzuki", "Skoda",
  "Ford", "Seat", "BMW", "Mercedes-Benz", "Audi", "Dacia", "Mazda", "Honda", "Mini", "Volvo", "Mitsubishi", "Tesla", "Jeep", "Smart", "Alfa Romeo", "Lancia",
  "Lexus", "Porsche", "Land Rover", "Jaguar", "Subaru", "Chevrolet", "Cupra", "DS", "BYD", "MG", "Polestar", "Isuzu", "SsangYong", "Daihatsu", "Chrysler", "Dodge", "Saab", "Abarth", "Infiniti", "Lada"];
export const FUELS = ["Βενζίνη", "Diesel", "Υβριδικό", "Plug-in υβριδικό", "Ηλεκτρικό", "Υγραέριο", "Φυσικό αέριο"];
export const COLORS: [string, string][] = [["#c7322b", "Κόκκινο"], ["#f3f3f3", "Λευκό"], ["#1d1d1f", "Μαύρο"], ["#9aa0a6", "Ασημί"], ["#5f6368", "Γκρι"],
  ["#1f4fbf", "Μπλε"], ["#0d7a4f", "Πράσινο"], ["#f2c230", "Κίτρινο"], ["#e8772e", "Πορτοκαλί"], ["#7a4a2b", "Καφέ"], ["#d9c7a3", "Μπεζ"]];

// Due kinds the driver tracks, in display order, with a hint for where to find the date.
export const DUE_KINDS: { kind: string; label: string; hint: string }[] = [
  { kind: "kteo", label: "ΚΤΕΟ", hint: "Γράφεται στο δελτίο ΚΤΕΟ και στο αυτοκόλλητο στο τζάμι." },
  { kind: "emissions", label: "Κάρτα καυσαερίων", hint: "Ανανεώνεται κάθε χρόνο σε πιστοποιημένο συνεργείο." },
  { kind: "insurance", label: "Ασφάλεια", hint: "Γράφεται στο συμβόλαιο ή στην ειδοποίηση πληρωμής." },
  { kind: "road_tax", label: "Τέλη κυκλοφορίας", hint: "Πληρώνονται κάθε χρόνο, έως τις 31 Δεκεμβρίου." },
  { kind: "service", label: "Τακτικό service", hint: "Συνήθως κάθε 12 μήνες ή 15.000 km." },
  { kind: "oil", label: "Αλλαγή λαδιών", hint: "Συνήθως κάθε 12 μήνες ή 10.000–15.000 km." },
  { kind: "tyres", label: "Έλεγχος ελαστικών", hint: "Κάθε χρόνο: πέλμα, φθορά και πίεση. Αλλάζουν συνήθως κάθε 3–4 χρόνια ή 40.000 km." },
  { kind: "battery", label: "Μπαταρία", hint: "Συνήθως κάθε 4–5 χρόνια." },
  { kind: "wipers", label: "Υαλοκαθαριστήρες", hint: "Κάθε χρόνο, πριν τον χειμώνα." },
  { kind: "first_aid", label: "Φαρμακείο", hint: "Η λήξη γράφεται στη συσκευασία. Συνήθως 5 χρόνια." },
  { kind: "fire_ext", label: "Πυροσβεστήρας", hint: "Η ημερομηνία ελέγχου γράφεται στην ετικέτα του. Ελέγχεται κάθε χρόνο." },
  { kind: "timing_belt", label: "Ιμάντας χρονισμού", hint: "Συνήθως κάθε 5–6 χρόνια ή 60.000–120.000 km. Δες το βιβλίο του αυτοκινήτου." },
  { kind: "brake_fluid", label: "Υγρά φρένων", hint: "Συνήθως κάθε 2 χρόνια." },
  { kind: "air_filter", label: "Φίλτρο αέρα", hint: "Συνήθως κάθε 2 χρόνια ή 30.000 km." },
  { kind: "cabin_filter", label: "Φίλτρο καμπίνας", hint: "Συνήθως κάθε χρόνο." },
  { kind: "fuel_filter", label: "Φίλτρο καυσίμου", hint: "Συνήθως κάθε 3 χρόνια." },
  { kind: "spark_plugs", label: "Μπουζί", hint: "Συνήθως κάθε 4 χρόνια (μόνο βενζίνη)." },
  { kind: "coolant", label: "Υγρό ψυγείου", hint: "Συνήθως κάθε 5 χρόνια." },
];
// «Πακέτο service»: changed together with a service. No reminders of their own: the service reminder lists the ones
// due by then (send_reminders), the service tile shows them, and a service job offers them as ticks (dueChanges).
export const BUNDLE = ["air_filter", "cabin_filter", "fuel_filter", "spark_plugs", "coolant", "brake_fluid"];
export const BUNDLE_MONTHS = 3; // due up to 3 months after the service date → change them at that service
/** Package kinds that fit the car: no spark plugs on diesel/electric, no air or fuel filter on electric. */
export const bundleFor = (fuel?: string) => BUNDLE.filter((k) =>
  !(k === "spark_plugs" && (fuel === "Diesel" || fuel === "Ηλεκτρικό")) && !((k === "air_filter" || k === "fuel_filter") && fuel === "Ηλεκτρικό"));
// Icon per due date, the same on the garage home and the car page.
// The car page shows the dates in these groups (every DUE_KINDS kind belongs to one; keep in step).
export const DUE_GROUPS: { key: string; label: string; icon: IconName; kinds: string[] }[] = [
  { key: "legal", label: "Υποχρεωτικά", icon: "badge", kinds: ["kteo", "insurance", "road_tax", "emissions", "first_aid", "fire_ext"] },
  { key: "maint", label: "Συντήρηση", icon: "wrench", kinds: ["service", "oil", "tyres", "battery", "timing_belt", "wipers"] },
];
export const dueGroups = () => DUE_GROUPS.map((g) => ({ ...g, items: g.kinds.map((k) => DUE_KINDS.find((d) => d.kind === k)!).filter(Boolean) }));
export const DUE_ICON: Record<string, IconName> = { kteo: "badge", insurance: "shield", road_tax: "receipt", service: "wrench", oil: "oil", tyres: "tyre", battery: "battery", wipers: "wiper", emissions: "smoke", first_aid: "medkit", fire_ext: "extinguisher", timing_belt: "belt", brake_fluid: "disc", air_filter: "filter", cabin_filter: "filter", fuel_filter: "fuel", spark_plugs: "plug", coolant: "thermo" };
// km of the next service: last service job with km + the car's interval (mirrors next_service_km() in the database).
export function nextServiceKm(car: Pick<Car, "service_every_km">, jobs: { kind: string; km: number; done_on: string }[]): number | null {
  const last = jobs.filter((j) => j.kind === "service" && j.km > 0).sort((a, b) => b.done_on.localeCompare(a.done_on) || b.km - a.km)[0];
  return last ? last.km + (car.service_every_km ?? 15000) : null;
}
export const dueHint = (kind: string) => DUE_KINDS.find((d) => d.kind === kind)?.hint ?? "";
export const dueLabel = (kind: string) => DUE_KINDS.find((d) => d.kind === kind)?.label ?? kind;

// Job kinds a driver can record in the service book.
export const JOB_KINDS: [string, string][] = [
  ["service", "Τακτικό service"], ["oil", "Αλλαγή λαδιών και φίλτρων"], ["kteo", "Έλεγχος ΚΤΕΟ"], ["insurance", "Ανανέωση ασφάλειας"],
  ["road_tax", "Πληρωμή τελών κυκλοφορίας"], ["tyres", "Αλλαγή ελαστικών"], ["battery", "Αλλαγή μπαταρίας"], ["wipers", "Αλλαγή υαλοκαθαριστήρων"], ["first_aid", "Ανανέωση φαρμακείου"], ["fire_ext", "Έλεγχος / αναγόμωση πυροσβεστήρα"],
  ["timing_belt", "Αλλαγή ιμάντα χρονισμού"], ["brake_fluid", "Αλλαγή υγρών φρένων"], ["air_filter", "Αλλαγή φίλτρου αέρα"], ["cabin_filter", "Αλλαγή φίλτρου καμπίνας"], ["fuel_filter", "Αλλαγή φίλτρου καυσίμου"], ["spark_plugs", "Αλλαγή μπουζί"], ["coolant", "Αλλαγή υγρού ψυγείου"],
  ["emissions", "Ανανέωση κάρτας καυσαερίων"], ["brakes", "Αλλαγή τακακιών / δισκόπλακων"], ["diag", "Διαγνωστικός έλεγχος"],
  ["ac", "Service κλιματισμού"], ["align", "Ζυγοστάθμιση / ευθυγράμμιση"], ["body", "Φανοποιία / βαφή"], ["wash", "Πλύσιμο"],
  ["detailing", "Detailing"], ["audio", "Εγκατάσταση ηχοσυστήματος / πολυμέσων"], ["rental", "Ενοικίαση αυτοκινήτου"], ["repair", "Επισκευή βλάβης"], ["custom", "Άλλη εργασία"],
];
// Icon per job kind (business services, service book).
export const JOB_ICON: Record<string, IconName> = {
  service: "wrench", oil: "oil", kteo: "badge", insurance: "shield", road_tax: "receipt", tyres: "tyre", battery: "battery", wipers: "wiper", first_aid: "medkit", fire_ext: "extinguisher", timing_belt: "belt", brake_fluid: "disc", air_filter: "filter", cabin_filter: "filter", fuel_filter: "fuel", spark_plugs: "plug", coolant: "thermo",
  emissions: "smoke", brakes: "gauge", diag: "engine", ac: "snow", align: "tyre", body: "car", wash: "drop", detailing: "star",
  audio: "speaker", rental: "key", repair: "wrench", custom: "tag",
};
export const jobLabel = (kind: string) => JOB_KINDS.find(([k]) => k === kind)?.[1] ?? kind;
// «Αλλαγή ελαστικών»: what was changed, kept as the job title. Every tyre job sets the next «Έλεγχος ελαστικών»
// a year later; the tyres date sheet also shows the last real change (not a rotation).
export const TYRE_SCOPES: { key: string; label: string; title: string }[] = [
  { key: "all", label: "Και τα 4", title: "Αλλαγή ελαστικών (και τα 4)" },
  { key: "two", label: "Τα 2", title: "Αλλαγή 2 ελαστικών" },
  { key: "one", label: "Ένα", title: "Αλλαγή ενός ελαστικού" },
  { key: "rotate", label: "Μπρος-πίσω", title: "Εναλλαγή ελαστικών μπρος-πίσω" },
];
export const tyreScopeOf = (title?: string) => TYRE_SCOPES.find((s) => s.title === title)?.key ?? "all";
// Months after which a job's due date comes round again (mirrors job_kinds.months in the database).
export const JOB_MONTHS: Record<string, number> = { kteo: 24, insurance: 12, road_tax: 12, service: 12, oil: 12, tyres: 12, battery: 48, wipers: 12, emissions: 12, first_aid: 60, fire_ext: 12, timing_belt: 60, brake_fluid: 24, air_filter: 24, cabin_filter: 12, fuel_filter: 36, spark_plugs: 48, coolant: 60 };

// ---------- dates (local Greek dates as YYYY-MM-DD) ----------
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(new Date());
const utc = (d: string) => { const [y, m, dd] = d.split("-").map(Number); return Date.UTC(y, m - 1, dd); };
export const daysUntil = (d: string) => Math.round((utc(d) - utc(today())) / 86400000);
export const fmtDate = (d: string) => { const [y, m, dd] = d.split("-"); return `${dd}/${m}/${y}`; }; // ΗΗ/ΜΜ/ΕΕΕΕ
export const addMonths = (d: string, n: number) => {
  const [y, m, dd] = d.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate(); // like Postgres: 31/01 + 1 month = 28/02
  return new Date(Date.UTC(y, m - 1 + n, Math.min(dd, last))).toISOString().slice(0, 10); // UTC date maths only
};
// Road tax (owner, 30/12/2026): valid to 31/12. Paid in November or December = next year's tax; earlier = late payment
// of this year. Mirrors road_tax_until() in the database.
export const roadTaxUntil = (d: string) => { const [y, m] = d.split("-").map(Number); return `${m >= 11 ? y + 1 : y}-12-31`; };
export const eur = (n: number) => new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" }).format(n);
export const kmFmt = (n: number) => new Intl.NumberFormat("el-GR").format(n) + " km";

export type DueState = "late" | "soon" | "month" | "ok";
export function dueState(d: string): DueState {
  const n = daysUntil(d);
  return n < 0 ? "late" : n <= 7 ? "soon" : n <= 30 ? "month" : "ok";
}
export function dueText(d: string) {
  const n = daysUntil(d);
  if (n < 0) {
    const ago = -n;
    if (ago === 1) return "έληξε χθες";
    if (ago <= 60) return `έληξε πριν ${ago} μέρες`;
    const m = Math.round(ago / 30.4);
    return m < 24 ? `έληξε πριν ${m} μήνες` : `έληξε πριν ${Math.round(m / 12)} χρόνια`;
  }
  if (n === 0) return "λήγει σήμερα";
  if (n === 1) return "αύριο";
  if (n <= 60) return `σε ${n} μέρες`;
  const months = Math.round(n / 30.4);
  return months < 24 ? `σε ${months} μήνες` : `σε ${Math.round(months / 12)} χρόνια`;
}

// ---------- gamification ----------
export type Mission = { key: string; label: string; points: number; done: boolean; step: string };

export function missions(car: Car, dues: Due[], hasPhoto: boolean, jobCount: number): Mission[] {
  const has = (k: string) => dues.some((d) => d.kind === k);
  return [
    { key: "basics", label: "Μάρκα, μοντέλο και πινακίδα", points: 10, done: true, step: "basics" },
    { key: "year", label: "Χρονολογία", points: 5, done: !!car.year, step: "basics" },
    { key: "km", label: "Χιλιόμετρα", points: 5, done: car.km > 0, step: "km" },
    { key: "kteo", label: "Λήξη ΚΤΕΟ", points: 15, done: has("kteo"), step: "kteo" },
    { key: "insurance", label: "Λήξη ασφάλειας", points: 15, done: has("insurance"), step: "insurance" },
    { key: "road_tax", label: "Τέλη κυκλοφορίας", points: 10, done: has("road_tax"), step: "road_tax" },
    { key: "service", label: "Τελευταίο service", points: 10, done: has("service"), step: "service" },
    { key: "oil", label: "Αλλαγή λαδιών", points: 5, done: has("oil"), step: "service" },
    { key: "tyres", label: "Ελαστικά", points: 5, done: has("tyres"), step: "tyres" },
    { key: "photo", label: "Φωτογραφία", points: 10, done: hasPhoto, step: "photo" },
    { key: "firstjob", label: "Πρώτη εργασία στο βιβλίο", points: 10, done: jobCount > 0, step: "service" },
  ];
}
// Points a due date adds to the score when it is first set (same as the missions above).
export const DUE_POINTS: Record<string, number> = { kteo: 15, insurance: 15, road_tax: 10, service: 10, oil: 5, tyres: 5 };
export const score = (ms: Mission[]) => ms.filter((m) => m.done).reduce((s, m) => s + m.points, 0);

export function level(s: number) {
  if (s >= 100) return { name: "Πλήρες προφίλ", tone: "champ", next: null };
  if (s >= 70) return { name: "Σχεδόν έτοιμο", tone: "gold", next: 100 };
  if (s >= 40) return { name: "Σε καλό δρόμο", tone: "silver", next: 70 };
  return { name: "Ξεκίνημα", tone: "bronze", next: 40 };
}
