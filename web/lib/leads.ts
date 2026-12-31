import type { LeadProfile } from "@/lib/leadProfile";
import { SITE } from "@/lib/site";
import { intl } from "@/lib/biz";
import type { IconName } from "@/components/Icon";

// Sales leads (admin). Stages in order; "lost" sits outside the line.
// `max`: days a lead may sit in the stage before it shows as stuck (orange; red at twice that).
export const STAGES = [
  { k: "new", l: "Νέο", d: "Μπήκε στο pipeline, δεν έγινε ακόμα επαφή", max: 3 },
  { k: "attempt", l: "Προσπάθεια", d: "Καλέσαμε ή πήγαμε, δεν μιλήσαμε ακόμα με τον υπεύθυνο", max: 7 },
  { k: "contacted", l: "Επικοινωνία", d: "Μιλήσαμε με τον υπεύθυνο", max: 7 },
  { k: "signed", l: "Εγγραφή", d: "Έφτιαξε λογαριασμό (αυτόματα με τον σύνδεσμο)", max: 14 },
  { k: "active", l: "Ενεργή χρήση", d: "Πέρασε εργασία ή ραντεβού (αυτόματα)", max: 30 },
  { k: "paying", l: "Πελάτης", d: "Πληρώνει συνδρομή", max: 0 },
] as const;
export const LOST = { k: "lost", l: "Χάθηκε", d: "Δεν ενδιαφέρεται" } as const;
export type Stage = (typeof STAGES)[number]["k"] | "lost";
export const STAGE_L: Record<string, string> = Object.fromEntries([...STAGES, LOST].map((s) => [s.k, s.l]));
/** How warm a lead is (the admin's judgement). Cards and lists show hot first. */
export const HEATS: [string, string, IconName][] = [["hot", "Ζεστό", "flame"], ["normal", "Κανονικό", "thermo"], ["cold", "Κρύο", "snow"]];
export const HEAT_L: Record<string, string> = Object.fromEntries(HEATS.map(([k, l]) => [k, l]));
export const HEAT_ICON: Record<string, IconName> = Object.fromEntries(HEATS.map(([k, , i]) => [k, i]));
export const heatRank = (k: string) => Math.max(0, HEATS.findIndex(([h]) => h === k));
export const STAGE_ICON: Record<string, IconName> = { vasi: "users", new: "plus", attempt: "redo", contacted: "chat", signed: "userplus", active: "bolt", paying: "euro", lost: "x" };
export const KIND_ICON: Record<string, IconName> = { call: "phone", email: "mail", viber: "chat", whatsapp: "chat", sms: "chat", messenger: "facebook", instagram: "instagram", tiktok: "tiktok", meeting: "users", note: "note", stage: "flag", system: "info" };
export const SOURCE_ICON: Record<string, IconName> = { "Google Maps": "map", "Κατάλογος online": "list", "Σύσταση": "users", "Επίσκεψη": "pin", "Τηλέφωνο": "phone", "Facebook/Instagram": "globe", "Instagram DM": "instagram", "Αναζήτηση Google": "search", "Φυλλάδιο / QR": "note", "Απευθείας (tutumu.gr)": "globe", "Εκδήλωση": "star", "Άλλο": "tag" };
/** The one list of stages every CRM view shows (filter, totals, board, map): «Βάση» (untouched rows, `isPool`), the pipeline stages, «Χάθηκε». */
export const FUNNEL: { k: string; l: string; icon: IconName; tone: string }[] = [
  { k: "vasi", l: "Βάση", icon: "users", tone: "base" },
  ...STAGES.map((s) => ({ k: s.k as string, l: s.l as string, icon: STAGE_ICON[s.k], tone: s.k === "new" ? "lead" : s.k === "attempt" || s.k === "contacted" ? "work" : "good" })),
  { k: "lost", l: "Χάθηκε", icon: "x", tone: "bad" },
];
/** Which «FUNNEL» stage a lead is in: «vasi» for untouched rows, otherwise its stage. */
export const funnelKey = (l: { stage: string; next_at?: string | null }) => (isPool(l) ? "vasi" : l.stage);
/** Area coverage colour class (c0..c4, admin.css): share of the area's businesses already on Tutumu. */
export function coverTone(won: number, den: number) {
  const p = den ? won / den : 0;
  return p >= 0.75 ? "c4" : p >= 0.5 ? "c3" : p >= 0.25 ? "c2" : won > 0 ? "c1" : "c0";
}
export const stageIx = (s: string) => STAGES.findIndex((x) => x.k === s);
/** Open = still in the pipeline (not paying, not lost): must always have a next action with a date. */
export const isOpen = (s: string) => !["paying", "lost"].includes(s);
/** A new lead nobody has started on yet (e.g. a bulk import): it needs no next step and never counts as stuck. */
export const isPool = (l: { stage: string; next_at?: string | null }) => l.stage === "new" && !l.next_at;
/** An open lead that needs a next step: not a pool row, no date, and not marked «Δεν χρειάζεται» (next_skip, migration 143). */
export const needsNext = (l: { stage: string; next_at?: string | null; next_skip?: string | null }) => isOpen(l.stage) && !l.next_at && !isPool(l) && !l.next_skip;

export const LOST_REASONS: [string, string][] = [
  ["not_interested", "Δεν ενδιαφέρεται"], ["price", "Τιμή / κόστος"], ["time", "Δεν έχει χρόνο"], ["other_tool", "Έχει άλλο πρόγραμμα"],
  ["no_reply", "Δεν απαντά"], ["closed", "Έκλεισε / δεν υπάρχει"], ["other", "Άλλο"],
];
export const LOST_L: Record<string, string> = Object.fromEntries(LOST_REASONS);
export const RECONTACT: [string, string][] = [["30", "Σε 1 μήνα"], ["90", "Σε 3 μήνες"], ["180", "Σε 6 μήνες"], ["", "Ποτέ"]];

const DAY = 86400000;
export const daysSince = (iso: string, now = Date.now()) => Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY));
/** Days in the current stage and how stuck that is: "" | "warn" | "late". */
export function aging(l: Pick<Lead, "stage" | "stage_changed_at"> & { next_at?: string | null }, now = Date.now()) {
  const days = daysSince(l.stage_changed_at, now);
  const max = isPool(l) ? 0 : STAGES.find((x) => x.k === l.stage)?.max ?? 0;
  return { days, tone: !max ? "" : days >= max * 2 ? "late" : days >= max ? "warn" : "" };
}

/** Normalised phone (last 10 digits) and name, for duplicate checks. */
export const phoneKey = (p: string | null | undefined) => (p ?? "").replace(/\D/g, "").slice(-10);
export const nameKey = (n: string | null | undefined) =>
  (n ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const areaKey = (a: string | null | undefined) => nameKey(a) || "";

export const CONSENT: Record<string, string> = { cold: "Χωρίς άδεια: μόνο προσωπική επαφή", customer: "Υπάρχων πελάτης", optin: "Έδωσε άδεια για μηνύματα" };
export const KINDS: [string, string][] = [["call", "Κλήση"], ["email", "Email"], ["viber", "Viber"], ["whatsapp", "WhatsApp"], ["sms", "SMS"], ["messenger", "Messenger"], ["instagram", "Instagram"], ["tiktok", "TikTok"], ["meeting", "Συνάντηση"], ["note", "Σημείωση"]];
export const KIND_L: Record<string, string> = { ...Object.fromEntries(KINDS), stage: "Στάδιο", system: "Σύστημα" };
/** Competitor platforms (from the competitor analysis in Project management). "other" = free text in platforms_other. */
export const PLATFORMS: [string, string][] = [
  ["vroum", "VROUM"], ["autoduder", "Autoduder"], ["tirect", "Tirect"], ["esynergeio", "e-synergeio"],
  ["myauto", "myAuto"], ["myservicebook", "MyServiceBook"], ["carall", "CarAll"], ["servicebook", "ServiceBook"], ["fixlio", "Fixlio"], ["plisimo", "Plisimo"], ["other", "Άλλη"],
];
export const PLATFORM_L: Record<string, string> = Object.fromEntries(PLATFORMS);
export const platformsText = (l: Pick<Lead, "platforms" | "platforms_other">) =>
  (l.platforms ?? []).map((k) => (k === "other" && l.platforms_other ? l.platforms_other : PLATFORM_L[k] ?? k)).join(", ");
export const SOURCES = ["Google Maps", "Κατάλογος online", "xo.gr", "Σύσταση", "Επίσκεψη", "Τηλέφωνο", "Facebook/Instagram", "Instagram DM", "Αναζήτηση Google", "Φυλλάδιο / QR", "Απευθείας (tutumu.gr)", "Εκδήλωση", "Άλλο"];

export type Lead = {
  next_skip?: string | null;
  id: string; name: string; type: string | null; area: string | null; address: string | null; contact_name: string | null;
  phone: string | null; email: string | null; website: string | null; source: string | null;
  consent: string; consent_note: string | null; do_not_contact: boolean; stage: Stage; lost_reason: string | null; lost_code: string | null;
  next_action: string | null; next_at: string | null; notes: string | null; plan: string | null; mrr: number | null; renews_at: string | null; renew_months: number;
  platforms: string[]; platforms_other: string | null; heat: string; facebook: string | null; instagram: string | null; tiktok: string | null; profile: Partial<LeadProfile>;
  business_id: string | null; token: string; created_at: string; stage_changed_at: string;
  attempt_at: string | null; contacted_at: string | null; demo_at: string | null; signed_at: string | null; active_at: string | null; paying_at: string | null; lost_at: string | null;
};
export const LEAD_COLS = "id, next_skip, name, type, area, address, contact_name, phone, email, website, source, consent, consent_note, do_not_contact, stage, lost_reason, lost_code, next_action, next_at, notes, plan, mrr, renews_at, renew_months, platforms, platforms_other, heat, facebook, instagram, tiktok, profile, business_id, token, created_at, stage_changed_at, attempt_at, contacted_at, demo_at, signed_at, active_at, paying_at, lost_at";

export const leadLink = (token: string) => `${SITE}/eggrafi/epixeirisi?lead=${token}`;
/** The CRM lists (board, list, map, actions) need no notes or ready-page profile: about 60% less to load. */
export const LEAD_LIST_COLS = LEAD_COLS.split(", ").filter((c) => !["notes", "profile", "consent_note"].includes(c)).join(", ");

/** The lead's ready page (preview of its Tutumu page, built from leads.profile), shared in calls and messages. */
/** With `src` it carries UTM tags (docs/marketing.md): utm_source = the app it is sent with, utm_medium=dm (email: email),
 *  utm_campaign `biz-call` (sent after a call, the phone buttons and copies) or `biz-dm` (a cold message on social). */
export type PageSrc = "viber" | "whatsapp" | "sms" | "email" | "instagram" | "facebook" | "tiktok";
export const pageLink = (token: string, src?: PageSrc, campaign: "biz-call" | "biz-dm" = "biz-call") =>
  `${SITE}/selida/${token}${src ? `?utm_source=${src}&utm_medium=${src === "email" ? "email" : "dm"}&utm_campaign=${campaign}` : ""}`;
export const pitch = (l: Pick<Lead, "contact_name" | "name" | "token">, src?: PageSrc, campaign?: "biz-call" | "biz-dm") =>
  `👋 Γεια${l.contact_name ? ` ${l.contact_name.split(" ")[0]}` : ""}! Είμαι από το Tutumu, την εφαρμογή για οδηγούς και συνεργεία. ` +
  `Ετοιμάσαμε δωρεάν τη σελίδα της ${l.name} με τις υπηρεσίες σας: ${pageLink(l.token, src, campaign)}\n\n` +
  `Με την εγγραφή (2 λεπτά, χωρίς κάρτα) δημοσιεύεται: οι πελάτες σας παίρνουν υπενθύμιση για το επόμενο service και ξαναγυρίζουν σε εσάς, και οι οδηγοί της περιοχής κλείνουν ραντεβού online.`;

/** Contact links for a lead: tel, Viber, WhatsApp, SMS, email (prefilled with the pitch). */
/** Bcc or forward emails here and they land in the lead's history (Brevo inbound parsing → /api/inbound, migration 112). */
export const CRM_INBOX = "log@crm.tutumu.gr";
export function contactLinks(l: Lead) {
  const m = l.phone ? intl(l.phone) : "";
  const text = (src: PageSrc) => encodeURIComponent(pitch(l, src));
  return {
    call: m ? `tel:+${m}` : "",
    viber: m ? `viber://chat?number=%2B${m}` : "",
    whatsapp: m ? `https://wa.me/${m}?text=${text("whatsapp")}` : "",
    sms: m ? `sms:+${m}?&body=${text("sms")}` : "",
    email: l.email ? `mailto:${l.email}?bcc=${encodeURIComponent(CRM_INBOX)}&subject=${encodeURIComponent(`Δωρεάν σελίδα για ${l.name} στο Tutumu`)}&body=${text("email")}` : "",
  };
}

/** A social handle from a profile URL or «@name» (null when it is not one). */
export function socialHandle(v: string | null | undefined, host: "facebook" | "instagram" | "tiktok") {
  const t = (v ?? "").trim();
  if (!t) return null;
  const m = t.match(new RegExp(`(?:https?://)?(?:[a-z]+\\.)?(?:${host === "facebook" ? "facebook\\.com|fb\\.com|m\\.me" : host + "\\.com"})/(?:@)?([^/?#\\s]+)`, "i"));
  if (m) return m[1] === "profile.php" ? null : decodeURIComponent(m[1]);
  return /^@?[\w.\-]{2,60}$/.test(t) ? t.replace(/^@/, "") : null;
}

/** Every handle in a field that may hold several (Instagram: comma, space or new line between them). */
export function socialHandles(v: string | null | undefined, host: "facebook" | "instagram" | "tiktok") {
  const all = (v ?? "").split(/[\s,;]+/).map((x) => socialHandle(x, host)).filter((x): x is string => !!x);
  return [...new Map(all.map((h) => [h.toLowerCase(), h])).values()];
}

/** Social message links: the chat when the profile is known, otherwise a search for the business. */
export function socialLinks(l: Pick<Lead, "name" | "area" | "website" | "facebook" | "instagram" | "tiktok">) {
  const q = encodeURIComponent([l.name, l.area].filter(Boolean).join(" "));
  const fb = socialHandle(l.facebook, "facebook") ?? socialHandle(l.website, "facebook");
  const ig = socialHandles(l.instagram, "instagram")[0] ?? null, tt = socialHandle(l.tiktok, "tiktok");
  return {
    messenger: { known: !!fb, url: fb ? `https://m.me/${fb}` : `https://www.facebook.com/search/pages/?q=${q}` },
    instagram: { known: !!ig, url: ig ? `https://ig.me/m/${ig}` : `https://www.google.com/search?q=${encodeURIComponent("site:instagram.com ")}${q}` },
    tiktok: { known: !!tt, url: tt ? `https://www.tiktok.com/@${tt}` : `https://www.tiktok.com/search/user?q=${encodeURIComponent(l.name)}` },
  };
}

/** Google Maps search for a lead; a route through several leads (Maps allows about 10 stops). */
export const mapsQuery = (l: Pick<Lead, "name" | "address" | "area">) => [l.name, l.address, l.area].filter(Boolean).join(", ");
export const mapsLink = (l: Pick<Lead, "name" | "address" | "area">) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery(l))}`;
export const routeLink = (ls: Pick<Lead, "name" | "address" | "area">[]) =>
  `https://www.google.com/maps/dir/${ls.slice(0, 10).map((l) => encodeURIComponent(mapsQuery(l))).join("/")}`;

/** Conversion counts for a set of leads: reached each stage at any time (lost leads keep the stages they reached). */
export function conversions(rows: Pick<Lead, "contacted_at" | "signed_at" | "active_at" | "paying_at" | "lost_at" | "stage">[]) {
  const n = rows.length;
  const contacted = rows.filter((r) => r.contacted_at).length;
  const signed = rows.filter((r) => r.signed_at).length;
  const active = rows.filter((r) => r.active_at).length;
  const paying = rows.filter((r) => r.paying_at && r.stage === "paying").length;
  const lost = rows.filter((r) => r.stage === "lost").length;
  return { n, contacted, signed, active, paying, lost };
}

const REACHED: Record<string, (r: Lead) => boolean> = {
  new: () => true, attempt: (r) => !!r.attempt_at || !!r.contacted_at, contacted: (r) => !!r.contacted_at, signed: (r) => !!r.signed_at,
  active: (r) => !!r.active_at, paying: (r) => !!r.paying_at && r.stage === "paying",
};
export type StageEvent = { lead_id: string; from_stage: string | null; to_stage: string | null; at: string };

/** Per stage: how many reached it, the share that went on to the next stage, and the average days spent in it (finished stays only). */
export function stageStats(rows: Lead[], events: StageEvent[]) {
  const ids = new Set(rows.map((r) => r.id));
  const stay: Record<string, number[]> = {};
  const byLead = new Map<string, StageEvent[]>();
  for (const e of events) if (ids.has(e.lead_id)) (byLead.get(e.lead_id) ?? byLead.set(e.lead_id, []).get(e.lead_id)!).push(e);
  for (const r of rows) {
    let from = "new", at = r.created_at;
    for (const e of (byLead.get(r.id) ?? []).sort((a, b) => a.at.localeCompare(b.at))) {
      (stay[from] ??= []).push((new Date(e.at).getTime() - new Date(at).getTime()) / 86400000);
      from = e.to_stage ?? from; at = e.at;
    }
  }
  return STAGES.map((st, i) => {
    const reached = rows.filter(REACHED[st.k]).length;
    const nxt = STAGES[i + 1];
    const went = nxt ? rows.filter(REACHED[nxt.k]).length : 0;
    const d = stay[st.k] ?? [];
    return { k: st.k, l: st.l, reached, conv: nxt && reached ? Math.round((went / reached) * 100) : null, avgDays: d.length ? d.reduce((a, b) => a + b, 0) / d.length : null, n: d.length };
  });
}

/** Per source: leads, how many signed, went live and pay. Sorted by live businesses. */
export function bySource(rows: Lead[]) {
  const m = new Map<string, Lead[]>();
  for (const r of rows) { const k = r.source || "Χωρίς πηγή"; (m.get(k) ?? m.set(k, []).get(k)!).push(r); }
  return [...m].map(([source, ls]) => {
    const c = conversions(ls);
    return { source, ...c, live: Math.round((c.active / (c.n || 1)) * 100) };
  }).sort((a, b) => b.active - a.active || b.signed - a.signed || b.n - a.n);
}

/** Area from a Greek address like "Λ. Πεντέλης 12, Χαλάνδρι 152 32": the last part, without the postcode. */
export function areaFromAddress(a: string | null | undefined) {
  const parts = (a ?? "").split(",").map((x) => x.replace(/(Τ\.\s?Κ\.?|ΤΚ|TK)\s*:?/g, "").replace(/\d{3}\s?\d{2}/g, "").replace(/\d+/g, "").trim()).filter((x) => x.length > 2);
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  return /^(ελλάδα|ελλαδα|greece|αττική|αττικη)$/i.test(last) && parts.length > 2 ? parts[parts.length - 2] : last;
}

/** Spread first contacts over working days: `perDay` leads a day from `start` (YYYY-MM-DD), skipping weekends. */
export function spreadDates(n: number, start: string, perDay: number) {
  const out: string[] = [];
  const d = new Date(`${start}T12:00:00Z`);
  const skip = () => { while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1); };
  skip();
  for (let i = 0; i < n; i++) {
    if (i && i % Math.max(1, perDay) === 0) { d.setUTCDate(d.getUTCDate() + 1); skip(); }
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

/** CRM «Ενέργειες»: the type of a next step, read from its text (owner, 30/12/2026). */
export const ACT_TYPES: [string, string, IconName][] = [["call", "Κλήσεις", "phone"], ["msg", "Μηνύματα", "chat"], ["email", "Email", "mail"], ["meet", "Συναντήσεις", "users"], ["other", "Άλλα", "flag"]];
export function actType(text: string | null | undefined): string {
  const t = (text ?? "").toLowerCase();
  if (/τηλ[εέ]φ|κλ[ηή]σ|ξαναπ[αά]ρ|πάρε|call/.test(t)) return "call";
  if (/viber|whatsapp|sms|μ[ηή]νυμ|instagram|messenger|dm|tiktok/.test(t)) return "msg";
  if (/email|e-mail|mail/.test(t)) return "email";
  if (/επ[ιί]σκεψ|συν[αά]ντ|παρουσ[ιί]α|ραντεβ|demo/.test(t)) return "meet";
  return "other";
}
/** The event kind a done step is logged as. */
export const actKind = (type: string) => ({ call: "call", msg: "note", email: "email", meet: "meeting" } as Record<string, string>)[type] ?? "note";
