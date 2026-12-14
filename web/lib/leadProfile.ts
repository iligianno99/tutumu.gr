// «Έτοιμο προφίλ» of a sales lead: what its Tutumu page would hold, read from the import notes
// («Υπηρεσίες: …», «Μάρκες: …», «Άλλα τηλέφωνα: …» lines from directory imports) and the lead's type and area.
// Stored in leads.profile (migration 60), shown on /selida/<token> and copied into the business by
// lead_claim_on_business() when the business signs up through the lead's link. Recomputed on every lead save and import
// (actions.ts); no path aliases here, so a one-off Node script can import it to backfill old leads.

export type LeadService = { name: string; kind: string };
export type LeadProfile = { services: LeadService[]; brands: string[]; landline: string | null; description: string };

// Upper case, no accents: the imports are in capitals and often without accents.
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

// First match wins; order matters (A/C before plain SERVICE, KTEO before ΕΛΕΓΧΟΣ…). Kinds are job_kinds keys allowed
// for a general garage or an electrician (business_type_kinds).
const SERVICE_MAP: [RegExp, string, string][] = [
  [/A\/C|FREON|ΚΛΙΜΑΤΙΣ/, "Service κλιματισμού (A/C)", "ac"],
  [/ΚΑΡΤΑ ΚΑΥΣΑΕΡ/, "Κάρτα καυσαερίων", "emissions"],
  [/ΚΤΕΟ|ΠΡΟΕΛΕΓΧ/, "Προετοιμασία για ΚΤΕΟ", "kteo"],
  [/ΔΙΑΓΝΩΣΤ|ΗΛΕΚΤΡΟΝΙΚΟΣ ΕΛΕΓΧ/, "Διαγνωστικός έλεγχος", "diag"],
  [/ΗΛΕΚΤΡΙΚΟΣ|ΗΛΕΚΤΡΟΛΟΓ/, "Ηλεκτρολογικές εργασίες", "repair"],
  [/ΜΠΑΤΑΡ/, "Μπαταρίες", "battery"],
  [/ΛΙΠΑΝΤ|ΛΑΔΙ/, "Αλλαγή λαδιών και φίλτρων", "oil"],
  [/ΦΡΕΝ/, "Φρένα", "brakes"],
  [/ΑΜΟΡΤΙΣ|ΜΠΡΟΣΤΙΝΟ ΣΥΣΤ|ΑΝΑΡΤΗΣ/, "Αμορτισέρ και μπροστινό σύστημα", "repair"],
  [/ΕΥΘΥΓΡ|ΖΥΓΟΣΤ/, "Ζυγοστάθμιση και ευθυγράμμιση", "align"],
  [/ΣΑΣΜΑΝ|DSG|ΚΙΒΩΤ/, "Επισκευή σασμάν", "repair"],
  [/ΜΠΕΚ/, "Καθαρισμός μπεκ", "repair"],
  [/ΚΙΝΗΤΗΡ|ΜΗΧΑΝΗ/, "Επισκευή κινητήρα", "repair"],
  [/ΜΙΖ|ΔΥΝΑΜΟ/, "Μίζες και δυναμό", "repair"],
  [/ΥΒΡΙΔ|ΗΛΕΚΤΡΙΚΟ$/, "Υβριδικά και ηλεκτρικά", "repair"],
  [/ΒΕΛΤΙΩ|ΒΕΤΙΩ|ΜΕΤΑΤΡΟΠ|TUNING/, "Βελτιώσεις και μετατροπές", "custom"],
  [/ΣΥΝΑΓΕΡΜ/, "Συναγερμοί", "custom"],
  [/ΑΝΑΠΑΛΑΙΩ/, "Αναπαλαιώσεις", "custom"],
  [/^SERVICE$|ΣΥΝΤΗΡΗΣ/, "Service και συντήρηση", "service"],
  [/ΕΠΙΣΚΕΥ/, "Επισκευές", "repair"],
];

const BRAND_MAP: [RegExp, string[]][] = [
  [/VOLKSWAGEN GROUP|VAG\b/, ["Volkswagen", "Audi", "Seat", "Skoda"]],
  [/MERCEDES/, ["Mercedes-Benz"]], [/^BMW/, ["BMW"]], [/CITRO/, ["Citroën"]], [/ALFA/, ["Alfa Romeo"]], [/LAND ROVER|RANGE ROVER/, ["Land Rover"]],
];
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase());

/** «Υπηρεσίες: A, B» → value after the label, or "". */
const line = (notes: string, label: string) => notes.match(new RegExp(`^\\s*${label}\\s*:\\s*(.+)$`, "m"))?.[1]?.trim() ?? "";
const split = (v: string) => v.split(/[,;·]/).map((x) => x.trim()).filter(Boolean);

// «στη Γλυφάδα», «στον Άλιμο»… Unknown areas fall back to «στην περιοχή X».
const IN_AREA: Record<string, string> = { "Άλιμος": "στον Άλιμο", "Γλυφάδα": "στη Γλυφάδα", "Αργυρούπολη": "στην Αργυρούπολη", "Ηλιούπολη": "στην Ηλιούπολη",
  "Βούλα": "στη Βούλα", "Βάρη": "στη Βάρη", "Ελληνικό": "στο Ελληνικό", "Παλαιό Φάληρο": "στο Παλαιό Φάληρο", "Νέα Σμύρνη": "στη Νέα Σμύρνη", "Άγιος Δημήτριος": "στον Άγιο Δημήτριο" };
const inArea = (a: string) => IN_AREA[a] ?? `στην περιοχή ${a}`;

export function leadProfile(l: { type?: string | null; area?: string | null; address?: string | null; notes?: string | null }): LeadProfile {
  const notes = l.notes ?? "";
  const services: LeadService[] = [];
  for (const raw of split(line(notes, "Υπηρεσίες"))) {
    const n = norm(raw);
    const hit = SERVICE_MAP.find(([re]) => re.test(n));
    if (hit && !services.some((s) => s.name === hit[1])) services.push({ name: hit[1], kind: hit[2] });
  }
  // An electrician's page should not list kinds it cannot record (no oil, kteo… for Ηλεκτρολογείο).
  const elec = l.type === "Ηλεκτρολογείο";
  const shown = (elec ? services.filter((s) => ["battery", "diag", "ac", "repair", "custom"].includes(s.kind)) : services).slice(0, 8);

  const brands: string[] = [];
  for (const raw of split(line(notes, "Μάρκες"))) {
    const n = norm(raw);
    const hit = BRAND_MAP.find(([re]) => re.test(n));
    for (const b of hit ? hit[1] : [raw.length <= 4 ? raw.toUpperCase() : titleCase(raw)]) if (!brands.includes(b)) brands.push(b);
  }

  const landline = line(notes, "Άλλα τηλέφωνα").match(/2\d{9}/)?.[0] ?? null;

  const type = l.type || "Συνεργείο αυτοκινήτων";
  const where = l.area ? ` ${inArea(l.area)}` : "";
  const parts = [`${type}${where}${l.address ? ` (${l.address.split(",")[0]})` : ""}.`];
  if (shown.length) parts.push(`Υπηρεσίες: ${shown.map((s) => s.name.charAt(0).toLowerCase() + s.name.slice(1)).join(", ")}.`);
  if (brands.length) parts.push(`Ειδίκευση: ${brands.join(", ")}.`);
  return { services: shown, brands, landline, description: parts.join(" ") };
}
