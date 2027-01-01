import type { Metadata } from "next";
import { fetchAll, fetchAllPar } from "@/lib/fetchAll";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import DateInput from "@/components/DateInput";
import {
  LEAD_LIST_COLS, LOST, LOST_REASONS, PLATFORMS, SOURCE_ICON, platformsText, STAGES, STAGE_ICON, aging, areaKey, bySource, contactLinks, conversions, isOpen, isPool, heatRank, HEATS, routeLink, stageStats, coverTone, STAGE_L, FUNNEL, funnelKey,
  type Lead, type StageEvent,
  ACT_TYPES, actType,
  needsNext,
} from "@/lib/leads";
import { addDays } from "@/lib/bookings";
import { fillLeadProfiles } from "@/lib/leadProfileFill";
import { fmtDate, today } from "@/lib/cars";
import { quickOutcome, setNext, skipNext } from "./actions";
import BrevoSync from "./BrevoSync";
import LeadBoard, { type BoardCard } from "./LeadBoard";
import DealBoard, { type DealCard } from "./DealBoard";
import { dealOutcome, healthNext, healthUpsell } from "./dealActions";
import { PAY_COLS, PAY_STATE, payName, payState, type Payment } from "@/lib/payments";
import { DEAL_COLS, DEAL_PRODUCTS, DEAL_STAGES, HEALTH, PIPES, dealAmount, net, perL, yearly, type SubItem, dealName, dealStageL, healthAction, isDealOpen, type Deal, type Health, type Pipe } from "@/lib/deals";
import Playbooks from "./Playbooks";
import HeatHint, { type HeatSuggestion } from "./HeatHint";
import AreaMap from "./AreaMap";
import GetForm from "@/components/GetForm";
import IconSelect, { type IconOpt } from "./IconSelect";
import { typeByName } from "@/lib/biz";
import { locateAreas } from "./mapActions";
import GeoFill from "./GeoFill";
import { Empty, Fact, H, HeatBadge, StageBadge } from "./Bits";
import type { IconName } from "@/components/Icon";
import "../../garage.css";
import "../../epixeirisi/biz.css";
import "../admin.css";

export const metadata: Metadata = { title: "CRM" };
export const maxDuration = 60; // «Βρες τες» on the map works in rounds of ~45 seconds (1 OpenStreetMap request a second)

type SP = { w?: string; t?: string; gr?: string; vw?: string; per?: string; typ?: string; pipe?: string; pl?: string; v?: string; q?: string; stadio?: string; p?: string; ok?: string; error?: string; ola?: string; th?: string; c?: string };
const VIEWS: [string, string, IconName][] = [["pipeline", "Pipeline", "kanban"], ["simera", "Ενέργειες", "list"], ["ygeia", "Υγεία", "gauge"], ["anafores", "Αναφορές", "chart"], ["senaria", "Σενάρια", "book"]];
const PERIODS: [string, string][] = [["", "Όλα"], ["30", "30 ημέρες"], ["90", "90 ημέρες"]];
const OKS: Record<string, string> = {
  deleted: "Το lead διαγράφηκε.", noanswer: "Καταγράφηκε: δεν απάντησε. Ξανά την επόμενη εργάσιμη.", done: "Έγινε· γράφτηκε στο ιστορικό.", archive: "Η ενέργεια αρχειοθετήθηκε.", tomorrow: "Μετατέθηκε για την επόμενη εργάσιμη.",
  week: "Μετατέθηκε για μία εβδομάδα από σήμερα.",  deal_new: "Η ευκαιρία αποθηκεύτηκε.", health_next: "Μπήκε στις «Ενέργειες» με την προτεινόμενη ενέργεια.", next: "Η επόμενη ενέργεια αποθηκεύτηκε.", batch_0: "Δεν έμεινε κανένα lead στη λίστα.",
};
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const eur = (n: number) => n.toLocaleString("el-GR", { style: "currency", currency: "EUR" });
const dd = (n: number) => `${n} ${n === 1 ? "μέρα" : "μέρες"}`;

/** Legend of the map coverage colours (`coverTone()` in lib/leads.ts). Module level: the page calls SalesMap after its own return. */
const COVER: [string, string][] = [["c0", "καμία ακόμα"], ["c1", "κάτω από 25%"], ["c2", "25–49%"], ["c3", "50–74%"], ["c4", "75% και πάνω"]];

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const now = today(), ms = Date.now();
  // «Λίστα» and «Περιοχές» are displays of the Sales pipeline now (old links ?v=lista / ?v=perioxes still work)
  const view = sp.v === "lista" || sp.v === "perioxes" ? "pipeline" : VIEWS.some(([k]) => k === sp.v) ? sp.v! : "pipeline";
  const vw = sp.v === "lista" ? "lista" : sp.v === "perioxes" ? "xartis" : ["lista", "xartis"].includes(sp.vw ?? "") ? sp.vw! : "pinakas";
  const supabase = await createClient();
  // Speed (owner 31/12/2026): the count, crm_sync and the profile fill run together, then every page of leads at once, slim columns.
  const [{ count: leadN }] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }),
    supabase.rpc("crm_sync"), fillLeadProfiles(supabase),
  ]);
  const all = (await fetchAllPar(leadN ?? 0, (a, b) => supabase.from("leads").select(LEAD_LIST_COLS).order("created_at", { ascending: false }).order("id").range(a, b))) as unknown as Lead[];
  const open = all.filter((l) => isOpen(l.stage));
  const due = all.filter((l) => l.next_at && l.next_at <= now && l.stage !== "paying").sort((a, b) => a.next_at!.localeCompare(b.next_at!) || a.created_at.localeCompare(b.created_at));
  const noNext = open.filter((l) => needsNext(l));
  // Renewal / Upselling deals (renewals open on their own 45 days before the paid period ends) and customer health.
  const [{ data: dl }, { data: hl }, { data: pd }, { count: metaN }] = await Promise.all([
    supabase.from("deals").select(DEAL_COLS).or(`closed_at.is.null,closed_at.gte.${addDays(now, -90)}`).order("created_at", { ascending: false }).limit(1000),
    supabase.rpc("admin_business_health"),
    supabase.from("payments").select(PAY_COLS).is("paid_on", null).lte("due_on", addDays(now, 7)).order("due_on").limit(200),
    supabase.from("meta_inbox").select("id", { count: "exact", head: true }),
  ]);
  const deals = (dl ?? []) as Deal[];
  const paysDue = (pd ?? []) as Payment[];
  const paysLate = paysDue.filter((p) => p.due_on <= now);
  const health = ((hl ?? []) as Health[]).filter((h) => !h.is_test && h.status !== "rejected");
  const leadById = new Map(all.map((l) => [l.id, l]));
  const healthByLead = new Map(health.filter((h) => h.lead_id).map((h) => [h.lead_id!, h]));
  const openDeals = deals.filter((d) => isDealOpen(d.stage));
  const dealsDue = openDeals.filter((d) => d.next_at && d.next_at <= now).sort((a, b) => a.next_at!.localeCompare(b.next_at!));
  const risk = health.filter((h) => h.level === "risk");
  // «Ενέργειες»: suggested interest (replies, page views, silence) and possible duplicates (migration 144)
  const [{ data: hsd }, { data: dpd }] = view === "simera" ? await Promise.all([supabase.rpc("admin_heat_suggestions"), supabase.rpc("admin_lead_dups")]) : [{ data: [] }, { data: [] }];
  const heatSug = ((hsd ?? []) as HeatSuggestion[]).filter((x) => x.suggest !== x.heat && leadById.has(x.lead_id)).sort((x, y) => Math.abs(y.score) - Math.abs(x.score));
  const dupPairs = ((dpd ?? []) as unknown[]).length;
  const pipe: Pipe = PIPES.some(([k]) => k === sp.pipe) ? sp.pipe as Pipe : "sales";
  // Map: coordinates per area name (migration 87) and the areas of businesses already on Tutumu
  const [{ data: gd }, { data: bd }] = view === "pipeline" && pipe === "sales" && vw === "xartis"
    ? await Promise.all([fetchAll((a, b) => supabase.from("area_geo").select("key, name, lat, lon, shape, shape_name, shape_at").order("key").range(a, b)).then((data) => ({ data })), fetchAll((a, b) => supabase.from("businesses").select("id, area, name, slug").eq("status", "active").order("id").range(a, b)).then((data) => ({ data }))])
    : [{ data: [] }, { data: [] }];
  const geo = new Map(((gd ?? []) as { key: string; name: string; lat: number | null; lon: number | null; shape: unknown; shape_name: string | null; shape_at: string | null }[]).map((g) => [g.key, g]));
  // Active businesses that no lead is linked to (older sign-ups): counted and listed on the map on top of the leads.
  const linkedBiz = new Set(all.map((l) => l.business_id).filter(Boolean));
  const bizOut = ((bd ?? []) as { id: string; area: string | null; name: string; slug: string | null }[]).filter((b) => b.area && !/\(test\)/i.test(b.name) && !linkedBiz.has(b.id));

  const nextText = (l: Lead) => `${l.next_action || "Επόμενη ενέργεια"}${l.next_at ? ` · ${l.next_at === now ? "σήμερα" : fmtDate(l.next_at)}` : ""}`;
  const nextTone = (l: Lead) => (l.next_at && l.next_at < now ? "late" : l.next_at === now ? "today" : "");
  const Next = ({ l }: { l: Lead }) => isPool(l) ? null : needsNext(l) ? <span className="ld-nonext">Χωρίς επόμενο βήμα</span>
    : l.next_at || l.next_action ? <span className={`ld-next ${nextTone(l)}`}><Icon n="cal" s={14} /> {nextText(l)}</span> : null;
  const Age = ({ l }: { l: Lead }) => { if (!isOpen(l.stage)) return null; const a = aging(l, ms); return <span className={`ld-age ${a.tone}`}><Icon n="clock" s={13} /> {a.days ? `${dd(a.days)} εδώ` : "σήμερα εδώ"}</span>; };
  const Facts = ({ l, phone = false }: { l: Lead; phone?: boolean }) => (l.type || l.area || l.contact_name || (phone && l.phone)) ? (
    <span className="ld-facts">
      {l.type ? <Fact i="store">{l.type}</Fact> : null}{l.area ? <Fact i="pin">{l.area}</Fact> : null}
      {l.contact_name ? <Fact i="user">{l.contact_name}</Fact> : null}{phone && l.phone ? <Fact i="phone">{l.phone}</Fact> : null}
    </span>) : null;
  const Comp = ({ l }: { l: Lead }) => l.platforms?.length ? <span className="ld-comp"><Icon n="store" s={13} /> Σε: {platformsText(l)}</span> : null;
  const gm = /^geo_(\d+)_(\d+)$/.exec(sp.ok ?? "");
  const bv = /^brevo_(\d+)_(\d+)_(\d+)_(\d+)_(\d+)_(\d+)_(\d+)$/.exec(sp.ok ?? "");
  const okMsg = gm ? `Βρέθηκαν ${gm[1]} περιοχές στον χάρτη${+gm[2] ? `· ${gm[2]} δεν βρέθηκαν (διόρθωσε το όνομα στο lead)` : ""}.` : bv ? `Brevo${sp.c ? ` «${sp.c}»` : ""}: ελέγχθηκαν ${bv[1]} · άνοιξαν ${bv[2]} · πάτησαν ${bv[3]}. Έγιναν Κανονικό ${bv[4]}, Ζεστό ${bv[5]}${+bv[6] ? `, διαγράφηκαν ${bv[6]}` : ""}${+bv[7] ? `, γύρισαν πίσω ${bv[7]}` : ""}.` : sp.ok ? OKS[sp.ok] ?? (/^batch_\d+$/.test(sp.ok) ? `Ξεκίνησαν ${sp.ok.slice(6)} leads: είναι παρακάτω, για σήμερα.` : undefined) ?? (/^\d+(_\d+)?$/.test(sp.ok) ? `Προστέθηκαν ${sp.ok.split("_")[0]} leads.${sp.ok.includes("_") ? ` Παραλείφθηκαν ${sp.ok.split("_")[1]} που υπήρχαν ήδη.` : ""}` : undefined) : undefined;

  return (
    <>
      <div className="ld-top"><h1>CRM</h1><div className="row ld-topacts" style={{ gap: 8, flexWrap: "wrap" }}><BrevoSync /><Link className="btn ghost sm ld-msg" href="/diaxeirisi/leads/meta" title="Μηνύματα Instagram/Messenger από λογαριασμούς που δεν είναι σε lead: σύνδεσέ τα με το lead τους"><Icon n="instagram" s={18} /> Μηνύματα<span className="ld-long"> χωρίς lead</span>{metaN ? <b>{metaN}</b> : null}</Link><Link className="btn ghost sm" href="/diaxeirisi/leads/eisagogi"><Icon n="list" s={18} /> Εισαγωγή</Link><Link className="btn sm" href="/diaxeirisi/leads/neo"><Icon n="plus" s={18} /> Νέο lead</Link></div></div>
      <Notice error={sp.error} info={okMsg} />
      <nav className="ld-tabs" aria-label="Προβολή">
        {VIEWS.map(([k, l, ic]) => (
          <Link key={k} href={k === "pipeline" ? "/diaxeirisi/leads" : `/diaxeirisi/leads?v=${k}`} className={view === k ? "on" : ""} aria-current={view === k ? "page" : undefined}>
            <Icon n={ic} s={17} /> {l}{k === "simera" && due.length + noNext.length + dealsDue.length + paysLate.length ? <small>{due.length + noNext.length + dealsDue.length + paysLate.length}</small> : k === "ygeia" && risk.length ? <small className="hl-n">{risk.length}</small> : null}
          </Link>
        ))}
      </nav>

      {view === "simera" ? <Today /> : view === "ygeia" ? <HealthView /> : view === "pipeline" ? <><PipeSwitch />{pipe === "sales" ? <Sales /> : <Deals p={pipe} />}</> : view === "senaria" ? <><p className="meta lb-help"><Icon n="info" s={15} /> Σενάρια για κλήσεις, μηνύματα και επισκέψεις. Μέσα σε κάθε lead εμφανίζονται με το όνομα και τη σελίδα του συμπληρωμένα.</p><Playbooks /></> : <Reports />}
    </>
  );

  // «Ενέργειες» (owner, 30/12/2026, like Pipedrive's Activities): every next step of leads and Renewal/Upselling deals,
  // grouped by day (late, today, tomorrow, next 7 days, later), filtered by period `w` and type `t` (actType()).
  function Activities() {
    type Act = { key: string; id: string; leadId: string; name: string; action: string; at: string; type: string; l?: Lead; d?: Deal };
    const acts: Act[] = [
      ...all.filter((l) => l.next_at && l.stage !== "paying").map((l): Act => ({ key: `l${l.id}`, id: l.id, leadId: l.id, name: l.name, action: l.next_action || "Επικοινωνία", at: l.next_at!, type: actType(l.next_action), l })),
      ...openDeals.filter((d) => d.next_at).map((d): Act => ({ key: `d${d.id}`, id: d.id, leadId: d.lead_id, name: leadById.get(d.lead_id)?.name ?? "Lead", action: d.next_action || "Επικοινωνία", at: d.next_at!, type: actType(d.next_action), d, l: leadById.get(d.lead_id) })),
    ].sort((x, y) => x.at.localeCompare(y.at) || x.name.localeCompare(y.name, "el"));
    const tom = addDays(now, 1), wk = addDays(now, 7);
    const bucket = (at: string) => at < now ? "late" : at === now ? "today" : at === tom ? "tomorrow" : at <= wk ? "week" : "later";
    const PER: [string, string, (b: string) => boolean][] = [
      ["todo", "Για να γίνουν", (b) => b === "late" || b === "today"], ["late", "Έχουν περάσει", (b) => b === "late"], ["today", "Σήμερα", (b) => b === "today"],
      ["tomorrow", "Αύριο", (b) => b === "tomorrow"], ["week", "Επόμενες 7 μέρες", (b) => b === "tomorrow" || b === "week"], ["all", "Όλες", () => true],
    ];
    const w = PER.some(([k]) => k === sp.w) ? sp.w! : "todo", t = ACT_TYPES.some(([k]) => k === sp.t) ? sp.t! : "";
    const inPer = (a: Act, k: string) => PER.find(([x]) => x === k)![2](bucket(a.at));
    const shown = acts.filter((a) => inPer(a, w) && (!t || a.type === t));
    const GROUPS: [string, string, string][] = [["late", "Έχουν περάσει", "red"], ["today", "Σήμερα", ""], ["tomorrow", "Αύριο", ""], ["week", "Επόμενες 7 μέρες", ""], ["later", "Αργότερα", ""]];
    const q = (k: string, tt = t) => `/diaxeirisi/leads?v=simera${k !== "todo" ? `&w=${k}` : ""}${tt ? `&t=${tt}` : ""}`;
    const when = (at: string) => { const b = bucket(at); const days = Math.round((Date.parse(now) - Date.parse(at)) / 86400000); return b === "late" ? `${fmtDate(at)} · ${dd(days)} πριν` : b === "today" ? "σήμερα" : b === "tomorrow" ? "αύριο" : fmtDate(at); };
    const Btn = ({ a, o, ic, label, cls = "btn ghost sm" }: { a: Act; o: string; ic: IconName; label: string; cls?: string }) => (
      <form action={a.d ? dealOutcome : quickOutcome}><Pending /><input type="hidden" name="id" value={a.id} /><input type="hidden" name="o" value={o} /><input type="hidden" name="w" value={w === "todo" ? "" : w} />{a.d ? <input type="hidden" name="from" value="simera" /> : null}<button className={cls}><Icon n={ic} s={16} /> {label}</button></form>
    );
    return (
      <section className="panel">
        <H i="list" n={acts.filter((a) => inPer(a, "todo")).length}>Ενέργειες</H>
        <nav className="act-per" aria-label="Πότε">
          {PER.map(([k, l]) => { const n = acts.filter((a) => inPer(a, k) && (!t || a.type === t)).length; return <Link key={k} href={q(k)} scroll={false} className={`${w === k ? "on" : ""}${k === "late" && n ? " red" : ""}`}>{l} <small>{n}</small></Link>; })}
        </nav>
        <nav className="act-typ" aria-label="Είδος">
          <Link href={q(w, "")} scroll={false} className={!t ? "on" : ""}>Όλα</Link>
          {ACT_TYPES.map(([k, l, ic]) => { const n = acts.filter((a) => inPer(a, w) && a.type === k).length; return n || t === k ? <Link key={k} href={q(w, k)} scroll={false} className={t === k ? "on" : ""}><Icon n={ic} s={15} /> {l} <small>{n}</small></Link> : null; })}
        </nav>
        {shown.length ? GROUPS.map(([g, gl, tone]) => {
          const rows = shown.filter((a) => bucket(a.at) === g);
          if (!rows.length) return null;
          return (
            <div key={g} className={`act-g ${tone}`}>
              <h3>{gl} <small>{rows.length}</small></h3>
              <ul className="ld-today">
                {rows.slice(0, 120).map((a) => {
                  const c = a.l ? contactLinks(a.l) : null, dnc = a.l?.do_not_contact, ic = (ACT_TYPES.find(([k]) => k === a.type) ?? ACT_TYPES[4])[2];
                  return (
                    <li key={a.key}>
                      <div className="ld-row"><Link href={a.d ? `/diaxeirisi/leads/${a.leadId}?deal=${a.id}#deals` : `/diaxeirisi/leads/${a.id}`}><b>{a.name}</b></Link>{a.d ? <DealBadge d={a.d} /> : a.l ? <StageBadge k={a.l.stage} /> : null}</div>
                      <span className={`ld-next ${g === "late" ? "late" : g === "today" ? "today" : ""}`}><Icon n={ic} s={14} /> {a.action} · {when(a.at)}</span>
                      {a.l && !a.d ? <Facts l={a.l} /> : a.d ? <span className="ld-facts"><Fact i="tag">{dealName(a.d)}</Fact>{a.d.amount ? <Fact i="euro">{dealAmount(a.d)}</Fact> : null}</span> : null}
                      <div className="ld-qa">
                        {!dnc && c?.call ? <a className="btn ghost sm" href={c.call}><Icon n="phone" s={16} /> Κλήση</a> : null}
                        {!dnc && c?.viber && a.type !== "call" ? <a className="btn ghost sm" href={c.viber}><Icon n="chat" s={16} /> Viber</a> : null}
                        <Btn a={a} o="done" ic="check" label="Έγινε" cls="btn sm ok" />
                        {!a.d && a.type === "call" ? <Btn a={a} o="noanswer" ic="phoneoff" label="Δεν σήκωσε" cls="btn ghost sm ld-noans" /> : null}
                        {g === "late" || g === "today" ? <Btn a={a} o="tomorrow" ic="redo" label="Αύριο" /> : null}
                        <Btn a={a} o="week" ic="cal" label="+1 εβδομάδα" />
                        <Btn a={a} o="archive" ic="x" label="Αρχειοθέτηση" cls="btn ghost sm act-arch" />
                      </div>
                    </li>
                  );
                })}
              </ul>
              {rows.length > 120 ? <p className="meta">Και {rows.length - 120} ακόμα.</p> : null}
            </div>
          );
        }) : open.length ? <Empty i="check" title={w === "todo" ? "Τίποτα για σήμερα" : "Καμία ενέργεια εδώ"}>{w === "todo" ? <>Καμία ενέργεια για σήμερα ή από πριν. Δες τις <Link href={q("week")}>επόμενες 7 μέρες</Link> ή ξεκίνα από τη <Link href="/diaxeirisi/leads?vw=lista&stadio=vasi&gr=perioxi">βάση σου ανά περιοχή</Link>.</> : "Άλλαξε φίλτρο για να δεις κι άλλες."}</Empty>
          : <Empty i="userplus" title="Δεν υπάρχουν leads ακόμα">Πρόσθεσε την πρώτη επιχείρηση που θέλεις να φέρεις στο Tutumu. <Link href="/diaxeirisi/leads/neo">Νέο lead</Link></Empty>}
        <p className="meta act-help"><Icon n="info" s={14} /> «Έγινε» γράφει την ενέργεια στο ιστορικό και αδειάζει το βήμα· αν χρειάζεται, όρισε το επόμενο στο «Χωρίς επόμενο βήμα» πιο κάτω ή στη σελίδα του lead. «Αρχειοθέτηση» τη βγάζει χωρίς να έγινε.</p>
      </section>
    );
  }

  function Today() {
    const stuck = open.filter((l) => aging(l, ms).tone === "late" && !due.includes(l));
    return (
      <>
        <Activities />

        {paysDue.length ? (
          <section className={`panel${paysLate.length ? " ld-warnbox" : ""}`}>
            <H i="receipt" n={paysDue.length}>Πληρωμές που λήγουν</H>
            <p className="meta">Ανοιχτές πληρωμές και δόσεις μέχρι {fmtDate(addDays(now, 7))}. Σημείωσε πότε πληρώθηκε από τη σελίδα του πελάτη.</p>
            <ul className="ld-today">{paysDue.map((p) => {
              const l = leadById.get(p.lead_id), st = payState(p, now), c = l ? contactLinks(l) : null;
              const late = Math.round((Date.parse(now) - Date.parse(p.due_on)) / 86400000);
              return (
                <li key={p.id}>
                  <div className="ld-row"><Link href={`/diaxeirisi/leads/${p.lead_id}#pay`}><b>{l?.name ?? "Πελάτης"}</b></Link><span className={`pay-st ${st}`}>{PAY_STATE[st]}</span></div>
                  <span className={`ld-next ${late > 0 ? "late" : late === 0 ? "today" : ""}`}><Icon n="euro" s={14} /> {payName(p)} · {eur(Number(p.amount))} · {late > 0 ? `${dd(late)} καθυστέρηση` : late === 0 ? "σήμερα" : fmtDate(p.due_on)}</span>
                  <div className="ld-qa">
                    {l && !l.do_not_contact && c?.call ? <a className="btn ghost sm" href={c.call}><Icon n="phone" s={16} /> Κλήση</a> : null}
                    <Link className="btn sm ok" href={`/diaxeirisi/leads/${p.lead_id}?plirothike=${p.id}#pay`}><Icon n="check" s={16} /> Πληρώθηκε</Link>
                  </div>
                </li>
              );
            })}</ul>
          </section>
        ) : null}

        {dupPairs ? (
          <p className="ld-hint"><span className="ld-hint-t"><Icon n="users" s={16} /> <b>{dupPairs}</b> {dupPairs === 1 ? "πιθανή διπλοεγγραφή" : "πιθανές διπλοεγγραφές"} (ίδιο τηλέφωνο, email, Instagram ή όνομα και περιοχή).</span><Link className="btn sm" href="/diaxeirisi/leads/dipla">Δες και ένωσε</Link></p>
        ) : null}

        {heatSug.length ? (
          <section className="panel">
            <H i="thermo" n={heatSug.length}>Πρόταση ενδιαφέροντος</H>
            <p className="meta">Από τις απαντήσεις στα μηνύματα, τις επισκέψεις στην έτοιμη σελίδα τους και το πόσο καιρό μένουν στο ίδιο στάδιο χωρίς απάντηση. Αλλάζει μόνο όταν πατήσεις.</p>
            {heatSug.slice(0, 12).map((x) => <HeatHint key={x.lead_id} s={x} back="/diaxeirisi/leads?v=simera" name={leadById.get(x.lead_id)!.name} />)}
          </section>
        ) : null}

        {risk.length ? (
          <section className="panel ld-warnbox">
            <H i="gauge" tone="red" n={risk.length}>Πελάτες σε κίνδυνο</H>
            <p className="meta">Επιχειρήσεις με χαμηλή υγεία: γράφτηκαν αλλά δεν χρησιμοποιούν το Tutumu. <Link href="/diaxeirisi/leads?v=ygeia">Όλη η υγεία</Link></p>
            <ul className="ld-mini">{risk.slice(0, 8).map((h) => <li key={h.business_id}><Link href={h.lead_id ? `/diaxeirisi/leads/${h.lead_id}` : "/diaxeirisi/leads?v=ygeia"}><b>{h.name}</b> <HealthBadge h={h} /> <span className="meta">{healthAction(h)}</span></Link></li>)}</ul>
          </section>
        ) : null}

        {noNext.length ? (
          <section className="panel ld-warnbox">
            <H i="alert" tone="red" n={noNext.length}>Χωρίς επόμενο βήμα</H>
            <p className="meta">Κάθε ανοιχτό lead χρειάζεται μια επόμενη ενέργεια με ημερομηνία, αλλιώς ξεχνιέται.</p>
            <ul className="ld-today">
              {noNext.slice(0, 15).map((l) => (
                <li key={l.id}>
                  <div className="ld-row"><Link href={`/diaxeirisi/leads/${l.id}`}><b>{l.name}</b></Link><StageBadge k={l.stage} /></div>
                  <form action={setNext} className="ld-setnext"><Pending /><input type="hidden" name="id" value={l.id} />
                    <input name="next_action" aria-label="Επόμενη ενέργεια" placeholder="π.χ. Τηλέφωνο" defaultValue="Τηλέφωνο" />
                    <DateInput id={`nx-${l.id}`} name="next_at" defaultValue={now} min={now} required />
                    <button className="btn sm"><Icon n="check" s={16} /> Αποθήκευση</button>
                  </form>
                  <form action={skipNext} className="ld-setnext ld-skip"><Pending /><input type="hidden" name="id" value={l.id} />
                    <input name="reason" aria-label="Γιατί δεν χρειάζεται" defaultValue="Μιλάμε συχνά στα μηνύματα" maxLength={120} />
                    <button className="btn sm ghost"><Icon n="x" s={16} /> Δεν χρειάζεται</button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {stuck.length ? (
          <section className="panel">
            <H i="clock" tone="orange" n={stuck.length}>Κολλημένα</H>
            <p className="meta">Έμειναν στο ίδιο στάδιο πάνω από τον διπλάσιο συνηθισμένο χρόνο.</p>
            <ul className="ld-mini">{stuck.slice(0, 10).map((l) => <li key={l.id}><Link href={`/diaxeirisi/leads/${l.id}`}><b>{l.name}</b> <StageBadge k={l.stage} /> <Age l={l} /></Link></li>)}</ul>
          </section>
        ) : null}

      </>
    );
  }

  function DealBadge({ d }: { d: Deal }) {
    return <span className={`ld-st d-${d.stage}`}>{d.pipeline === "renewal" ? "Ανανέωση" : "Upselling"} · {dealStageL(d.pipeline, d.stage)}</span>;
  }
  function HealthBadge({ h }: { h: Pick<Health, "level" | "score"> }) {
    return <span className={`hl-b ${h.level}`}><Icon n={HEALTH[h.level].icon} s={13} /> {HEALTH[h.level].l} · {h.score}</span>;
  }

  function PipeSwitch() {
    const count = (p: Pipe) => p === "sales" ? open.filter((l) => !isPool(l)).length : openDeals.filter((d) => d.pipeline === p).length;
    return (
      <nav className="pipe-sw" aria-label="Pipeline">
        {PIPES.map(([k, l, ic]) => (
          <Link key={k} href={k === "sales" ? "/diaxeirisi/leads" : `/diaxeirisi/leads?pipe=${k}`} className={pipe === k ? "on" : ""} aria-current={pipe === k ? "page" : undefined}>
            <Icon n={ic} s={17} /> {l} <small>{count(k)}</small>
          </Link>
        ))}
      </nav>
    );
  }

  function Deals({ p }: { p: "renewal" | "upsell" }) {
    const mine = deals.filter((d) => d.pipeline === p);
    const cards: DealCard[] = mine.filter((d) => isDealOpen(d.stage) || d.stage === "won").filter((d) => d.stage !== "won" || (d.closed_at ?? "") >= addDays(now, -30)).map((d) => {
      const l = leadById.get(d.lead_id), h = healthByLead.get(d.lead_id);
      const left = d.due_at ? Math.round((Date.parse(d.due_at) - Date.parse(now)) / 86400000) : null;
      return {
        id: d.id, lead: l?.name ?? "Lead", leadId: d.lead_id, name: dealName(d), amount: dealAmount(d), stage: d.stage, phone: l?.phone ?? "",
        due: d.due_at && d.stage !== "won" ? (p === "renewal" ? (left! < 0 ? `έληξε πριν ${dd(-left!)}` : left === 0 ? "λήγει σήμερα" : `λήγει σε ${dd(left!)}`) : `κλείσιμο ${fmtDate(d.due_at)}`) : "",
        dueTone: left !== null && d.stage !== "won" ? (left < 7 ? "late" : left < 21 ? "today" : "") : "",
        next: d.stage === "won" ? "" : d.next_at ? `${d.next_action || "Επικοινωνία"} · ${d.next_at === now ? "σήμερα" : fmtDate(d.next_at)}` : "",
        nextTone: d.next_at && d.next_at < now ? "late" : d.next_at === now ? "today" : "",
        days: Math.max(0, Math.floor((ms - Date.parse(d.stage_changed_at)) / 86400000)), health: h?.level ?? "", healthL: h ? `${HEALTH[h.level].l} ${h.score}` : "",
      };
    });
    const cols = DEAL_STAGES[p].map(({ k, l, icon }) => ({ k, l, icon }));
    const won = mine.filter((d) => d.stage === "won"), lost = mine.filter((d) => d.stage === "lost");
    const sum = (xs: Deal[]) => xs.reduce((a, d) => a + (d.period === "year" ? net(d.amount, d.discount_pct) : 0), 0);
    const onceSum = (xs: Deal[]) => xs.reduce((a, d) => a + (d.period === "once" ? net(d.amount, d.discount_pct) : 0), 0);
    const openMine = mine.filter((d) => isDealOpen(d.stage));
    // Upselling ideas: healthy businesses with a lead and no open upsell; renewals: customers without a renewal date
    const ideas = p === "upsell" ? health.filter((h) => h.level === "good" && h.lead_id && !openMine.some((d) => d.lead_id === h.lead_id)) : [];
    const noDate = p === "renewal" ? all.filter((l) => l.stage === "paying" && !l.renews_at) : [];
    return (
      <>
        <p className="meta lb-help"><Icon n="info" s={15} /> {p === "renewal"
          ? "Κάθε πελάτης μπαίνει εδώ μόνος του 45 μέρες πριν την ετήσια ανανέωση, με ποσό = πακέτο + ετήσια πρόσθετα + ό,τι οφείλεται αναλογικά από upsellings. «Ανανεώθηκε» πάει την ανανέωση έναν χρόνο μετά· «Δεν ανανέωσε» (από τη σελίδα του lead, με λόγο) τον βγάζει από τους πελάτες."
          : "Πρόσθετα και αναβαθμίσεις σε επιχειρήσεις που ήδη χρησιμοποιούν το Tutumu. Ένα ετήσιο πρόσθετο που κερδίζεται μπαίνει στη συνδρομή: μέχρι την ανανέωση χρεώνεται αναλογικά (ή δικό σου ποσό, ή δώρο) και το ποσό προστίθεται στην επόμενη ανανέωση. Τα εφάπαξ πληρώνονται αμέσως."}</p>
        <div className="crm-nums deal-nums">
          <span><Icon n="kanban" s={15} /> <b>{openMine.length}</b> ανοιχτές</span>
          {sum(openMine) ? <span><Icon n="euro" s={15} /> <b>{eur(sum(openMine))}</b>/χρόνο σε εξέλιξη</span> : null}
          <span><Icon n="check" s={15} /> <b>{won.length}</b> {p === "renewal" ? "ανανεώθηκαν" : "κερδήθηκαν"} (90 ημ.){sum(won) || onceSum(won) ? ` · ${[sum(won) ? `${eur(sum(won))}/χρόνο` : "", onceSum(won) ? `${eur(onceSum(won))} εφάπαξ` : ""].filter(Boolean).join(" + ")}` : ""}</span>
          <span><Icon n="x" s={15} /> <b>{lost.length}</b> {p === "renewal" ? "δεν ανανέωσαν" : "χάθηκαν"}</span>
        </div>
        {noDate.length ? <p className="ld-nonext-bar"><Icon n="alert" s={18} /> <b>{noDate.length} πελάτες χωρίς ημερομηνία ανανέωσης.</b> {noDate.slice(0, 5).map((l, i) => <span key={l.id}>{i ? ", " : ""}<Link href={`/diaxeirisi/leads/${l.id}?plironei=1#stage-pay`}>{l.name}</Link></span>)}</p> : null}
        {cards.length ? <DealBoard cols={cols} cards={cards} /> : (
          <Empty i={p === "renewal" ? "redo" : "spark"} title={p === "renewal" ? "Καμία ανανέωση ακόμα" : "Καμία ευκαιρία ακόμα"}>
            {p === "renewal" ? "Θα εμφανιστούν εδώ μόλις υπάρξουν πελάτες που λήγει η συνδρομή τους σε 45 μέρες." : "Άνοιξε μία από τις προτάσεις παρακάτω ή από τη σελίδα ενός lead, ενότητα «Ανανεώσεις & upselling»."}
          </Empty>
        )}
        {ideas.length ? (
          <section className="panel">
            <H i="spark" n={ideas.length}>Προτάσεις για upselling</H>
            <p className="meta">Επιχειρήσεις με καλή υγεία χωρίς ανοιχτή ευκαιρία: χρησιμοποιούν το Tutumu και είναι οι πιο πιθανοί να θέλουν κάτι ακόμα.</p>
            <ul className="ld-today">{ideas.slice(0, 12).map((h) => (
              <li key={h.business_id}>
                <div className="ld-row"><Link href={`/diaxeirisi/leads/${h.lead_id}`}><b>{h.name}</b></Link><HealthBadge h={h} /></div>
                <form action={healthUpsell} className="ld-setnext"><Pending /><input type="hidden" name="lead_id" value={h.lead_id!} />
                  <select name="product" aria-label="Τι να του προτείνεις" defaultValue="messages">{DEAL_PRODUCTS.map((x) => <option key={x.k} value={x.k}>{x.l}{x.amount ? ` · ${eur(x.amount)}${perL(x.period)}` : ""}</option>)}</select>
                  <button className="btn sm"><Icon n="plus" s={16} /> Άνοιξε ευκαιρία</button>
                </form>
              </li>
            ))}</ul>
          </section>
        ) : null}
      </>
    );
  }

  function HealthView() {
    const lv = (["risk", "warn", "good"] as const);
    const by = (k: Health["level"]) => health.filter((h) => h.level === k);
    return (
      <>
        <p className="meta lb-help"><Icon n="info" s={15} /> Σκορ 0–100 για κάθε επιχείρηση: πόσο πρόσφατα και πόσο συχνά μπαίνει (45), αν έστησε τη σελίδα (15), αν γράφει εργασίες και ραντεβού τις τελευταίες 30 μέρες (25) και αν πέρασε πελάτες (15). Αναπάντητα αιτήματα πάνω από 24 ώρες αφαιρούν 20. Καλή από 70, Προσοχή από 40. Οι επιχειρήσεις «(Test)» δεν μετράνε.</p>
        <div className="hl-sum">{lv.map((k) => <a key={k} href={`#hl-${k}`} className={`hl-card ${k}`}><Icon n={HEALTH[k].icon} s={18} /><b>{by(k).length}</b><small>{HEALTH[k].l}</small></a>)}</div>
        {lv.map((k) => by(k).length ? (
          <section key={k} className="panel jump-t" id={`hl-${k}`}>
            <H i={HEALTH[k].icon} tone={k === "risk" ? "red" : k === "warn" ? "orange" : ""} n={by(k).length}>{HEALTH[k].l}</H>
            <ul className="hl-list">{by(k).map((h) => {
              const act = healthAction(h);
              const l = h.lead_id ? leadById.get(h.lead_id) : undefined;
              return (
                <li key={h.business_id}>
                  <div className="hl-top">
                    <span className={`hl-ring ${h.level}`} style={{ ["--p" as string]: h.score }} aria-label={`Υγεία ${h.score} από 100`}><b>{h.score}</b></span>
                    <div className="hl-who">
                      <b>{l ? <Link href={`/diaxeirisi/leads/${l.id}`}>{h.name}</Link> : h.name}</b>
                      <span className="ld-facts">
                        <Fact i="clock">{h.last_seen ? (h.last_seen === now ? "μπήκε σήμερα" : `μπήκε ${fmtDate(h.last_seen)}`) : "δεν μπήκε ποτέ"}</Fact>
                        <Fact i="cal">{h.days_30} μέρες χρήσης / 30</Fact><Fact i="wrench">{h.work_30} εργασίες ή ραντεβού / 30</Fact><Fact i="users">{h.customers} πελάτες</Fact>
                      </span>
                      {l ? <span className="ld-badges"><StageBadge k={l.stage} />{l.next_at ? <span className={`ld-next ${nextTone(l)}`}><Icon n="cal" s={13} /> {nextText(l)}</span> : null}</span> : null}
                    </div>
                  </div>
                  {h.reasons.length ? <ul className="hl-why">{h.reasons.map((r) => <li key={r}><Icon n="alert" s={13} /> {r}</li>)}</ul> : null}
                  <p className="hl-act"><Icon n="arrow" s={15} /> <b>{act}</b></p>
                  {h.lead_id ? (
                    <div className="ld-qa">
                      {l && !l.do_not_contact && l.phone ? <a className="btn ghost sm" href={`tel:${l.phone.replace(/[^\d+]/g, "")}`}><Icon n="phone" s={16} /> Κλήση</a> : null}
                      {k !== "good" ? (
                        <form action={healthNext}><Pending /><input type="hidden" name="lead_id" value={h.lead_id} /><input type="hidden" name="next_action" value={act} /><input type="hidden" name="why" value={h.reasons.join(" · ")} /><button className="btn sm"><Icon n="sun" s={16} /> Στις «Ενέργειες»</button></form>
                      ) : (
                        <Link className="btn sm" href="/diaxeirisi/leads?pipe=upsell"><Icon n="spark" s={16} /> Upselling</Link>
                      )}
                    </div>
                  ) : <p className="meta">Δεν έχει lead στο CRM.</p>}
                </li>
              );
            })}</ul>
          </section>
        ) : null)}
        {!health.length ? <Empty i="gauge" title="Δεν υπάρχουν επιχειρήσεις ακόμα" /> : null}
      </>
    );
  }

  // Sales pipeline: one set of filters (area, stage, heat, type, competitor, search) for three displays: board, list, map.
  function Sales() {
    const q = (sp.q ?? "").trim();
    const ql = q.toLowerCase();
    const stage = [...STAGES.map((s) => s.k), "lost", "open", "nonext", "vasi", "leads"].includes(sp.stadio ?? "") ? sp.stadio! : "";
    const pl = sp.pl === "any" || PLATFORMS.some(([k]) => k === sp.pl) ? sp.pl! : "";
    const th = HEATS.some(([k]) => k === sp.th) ? sp.th! : "";
    const per = sp.per ?? "";
    const typ = sp.typ ?? "";
    const F = { q, stadio: stage, pl, th, per, typ };
    type FK = keyof typeof F;
    const gr = ["perioxi", "typos"].includes(sp.gr ?? "") ? sp.gr! : "";
    const href = (o: Partial<Record<FK | "vw" | "gr", string>> = {}) => {
      const v = { vw: vw === "pinakas" ? "" : vw, gr: vw === "lista" ? gr : "", ...F, ...o };
      const u = new URLSearchParams(Object.entries(v).filter(([, x]) => x) as [string, string][]).toString();
      return `/diaxeirisi/leads${u ? `?${u}` : ""}`;
    };
    const match = (l: Lead, skip?: FK) => (skip === "th" || !th || l.heat === th)
      && (skip === "pl" || !pl || (pl === "any" ? l.platforms?.length : l.platforms?.includes(pl)))
      && (skip === "stadio" || !stage || (stage === "vasi" ? isPool(l) : stage === "new" ? l.stage === "new" && !isPool(l) : stage === "leads" ? !isPool(l) : stage === "open" ? isOpen(l.stage) && !isPool(l) : stage === "nonext" ? needsNext(l) : l.stage === stage))
      && (skip === "per" || !per || areaKey(l.area) === per)
      && (skip === "typ" || !typ || (l.type ?? "") === typ)
      && (!ql || [l.name, l.area, l.contact_name, l.phone, l.email, l.type, l.address, l.source].some((x) => x?.toLowerCase().includes(ql)));
    const rows = all.filter((l) => match(l));
    // options with counts under the other filters
    const opts = (k: FK, key: (l: Lead) => string, label: (l: Lead) => string) => {
      const m = new Map<string, { l: string; n: number }>();
      for (const l of all) { if (!match(l, k)) continue; const x = key(l); if (!x) continue; const o = m.get(x) ?? { l: label(l), n: 0 }; o.n++; m.set(x, o); }
      return [...m].sort((a, b) => b[1].n - a[1].n || a[1].l.localeCompare(b[1].l, "el"));
    };
    const areas = opts("per", (l) => areaKey(l.area), (l) => l.area!.trim());
    const types = opts("typ", (l) => l.type ?? "", (l) => l.type!);
    const cnt = (f: (l: Lead) => boolean) => rows.filter(f).length;
    // per stage, under the other filters (so every stage keeps its number while one is picked)
    const byStage = new Map<string, number>();
    for (const l of all) if (match(l, "stadio")) byStage.set(funnelKey(l), (byStage.get(funnelKey(l)) ?? 0) + 1);
    const active = (Object.keys(F) as FK[]).filter((k) => F[k]);
    const chipL: Record<FK, string> = {
      q: `«${q}»`, per: areas.find(([k]) => k === per)?.[1].l ?? per, typ, th: HEATS.find(([k]) => k === th)?.[1] ?? th,
      pl: pl === "any" ? "Σε ανταγωνιστή" : PLATFORMS.find(([k]) => k === pl)?.[1] ?? pl,
      stadio: stage === "leads" ? "Leads" : stage === "open" ? "Ανοιχτά" : stage === "nonext" ? "Χωρίς επόμενο βήμα" : FUNNEL.find((x) => x.k === stage)?.l ?? stage,
    };
    const stageOpts: IconOpt[] = [{ v: "", l: "Όλα", i: "kanban" }, ...FUNNEL.map((x) => ({ v: x.k, l: x.l, i: x.icon, n: byStage.get(x.k) ?? 0, tone: x.tone }))];
    // older links (totals of before, «Σήμερα») may still ask for these groups
    if (["leads", "open", "nonext"].includes(stage)) stageOpts.push({ v: stage, l: chipL.stadio, i: "funnel" });
    const heatOpts: IconOpt[] = [{ v: "", l: "Όλα", i: "thermo" }, ...HEATS.map(([k, t, ic]) => ({ v: k, l: t, i: ic, tone: `h-${k}` }))];
    const typeOpts: IconOpt[] = [{ v: "", l: "Όλοι", i: "store" }, ...types.map(([k, o]) => ({ v: k, l: o.l, i: (typeByName(o.l)?.icon ?? "store") as IconName, n: o.n }))];
    return (
      <>
        <nav className="pipe-vw" aria-label="Εμφάνιση">
          {([["pinakas", "Pipeline", "kanban"], ["lista", "Λίστα", "list"], ["xartis", "Χάρτης", "map"]] as [string, string, IconName][]).map(([k, t, ic]) => (
            <Link key={k} href={href({ vw: k === "pinakas" ? "" : k })} className={vw === k ? "on" : ""} aria-current={vw === k ? "page" : undefined}><Icon n={ic} s={16} /> {t}</Link>
          ))}
        </nav>
        <GetForm key={JSON.stringify(F) + q + vw} className="pl-filters" action="/diaxeirisi/leads">
          {vw !== "pinakas" ? <input type="hidden" name="vw" value={vw} /> : null}
          {vw === "lista" && gr ? <input type="hidden" name="gr" value={gr} /> : null}
          <div className="pl-q"><label className="sr-only" htmlFor="q">Αναζήτηση</label><Icon n="search" s={18} /><input id="q" name="q" type="search" defaultValue={q} placeholder="Όνομα, περιοχή, τηλέφωνο, email" /></div>
          <div className="pl-sel">
            <label className={per ? "set" : ""}><span>Περιοχή</span><i><Icon n="pin" s={16} /><select name="per" defaultValue={per}><option value="">Όλες ({areas.length})</option>{areas.map(([k, o]) => <option key={k} value={k}>{o.l} · {o.n}</option>)}</select></i></label>
            <div className={stage ? "set" : ""}><span>Στάδιο</span><IconSelect name="stadio" value={stage} opts={stageOpts} icon="kanban" /></div>
            <div className={th ? "set" : ""}><span>Ενδιαφέρον</span><IconSelect name="th" value={th} opts={heatOpts} icon="flame" /></div>
            <div className={typ ? "set" : ""}><span>Τύπος</span><IconSelect name="typ" value={typ} opts={typeOpts} icon="store" /></div>
            <label className={pl ? "set" : ""}><span>Ανταγωνιστής</span><i><Icon n="flag" s={16} /><select name="pl" defaultValue={pl}><option value="">Αδιάφορο</option><option value="any">Σε οποιονδήποτε</option>{PLATFORMS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></i></label>
          </div>
          <div className="pl-go">
            <button className="btn sm"><Icon n="funnel" s={16} /> Εφαρμογή</button>
            {<Link className={`pl-clr${active.length || q ? "" : " off"}`} href={vw === "pinakas" ? "/diaxeirisi/leads" : `/diaxeirisi/leads?vw=${vw}`} aria-label="Εκκαθάριση φίλτρων" title="Εκκαθάριση φίλτρων"><Icon n="x" s={20} /></Link>}
          </div>
        </GetForm>
        {active.length ? (
          <div className="chips crm-chips pl-on">
            {active.map((k) => <Link key={k} className="chip on" href={href({ [k]: "" })} aria-label={`Αφαίρεση φίλτρου ${chipL[k]}`}>{chipL[k]} <Icon n="x" s={13} /></Link>)}
            {active.length > 1 ? <Link className="chip" href={vw === "pinakas" ? "/diaxeirisi/leads" : `/diaxeirisi/leads?vw=${vw}`}>Καθαρισμός</Link> : null}
          </div>
        ) : null}
        <div className="pl-sum" role="group" aria-label="Σύνολα με τα φίλτρα">
          {FUNNEL.map(({ k, l: t, icon: ic, tone }) => (
            <Link key={k} href={href({ stadio: stage === k ? "" : k })} className={`${tone}${stage === k ? " on" : ""}`}>
              <span className="pl-ic"><Icon n={ic} s={18} /></span><b>{byStage.get(k) ?? 0}</b><small>{t}</small>
            </Link>
          ))}
        </div>
        {vw === "lista" ? <>
          <div className="pl-group" role="group" aria-label="Ομαδοποίηση"><span className="meta">Ομαδοποίηση:</span>
            {([["", "Καμία"], ["perioxi", "Περιοχή"], ["typos", "Τύπος"]] as const).map(([k, t]) => <Link key={k} href={href({ gr: k })} className={`chip${gr === k ? " on" : ""}`}>{t}</Link>)}
          </div>
          {gr ? <GroupedList rows={rows} by={gr} href={href} /> : <SalesList rows={rows} />}
        </> : vw === "xartis" ? <SalesMap rows={rows} href={href} /> : <Board rows={rows} />}
      </>
    );
  }

  function Board({ rows }: { rows: Lead[] }) {
    const onBoard = rows.filter((l) => (isOpen(l.stage) || l.stage === "paying") && !isPool(l));
    const pool = rows.filter(isPool).length;
    // From «Εγγραφή» on: when the business last opened Tutumu (customer health, by lead or business).
    const seenText = (l: Lead) => {
      if (l.stage !== "signed" && l.stage !== "active" && l.stage !== "paying") return "";
      const h = healthByLead.get(l.id) ?? health.find((x) => x.business_id === l.business_id);
      if (!h) return "";
      return !h.last_seen ? "Δεν μπήκε ποτέ" : h.last_seen === now ? "Μπήκε σήμερα" : `Μπήκε ${fmtDate(h.last_seen)}`;
    };
    const cards: BoardCard[] = onBoard.filter((l) => l.stage !== "paying").sort((x, y) => heatRank(x.heat) - heatRank(y.heat)).map((l) => {
      const a = aging(l, ms);
      return { id: l.id, name: l.name, type: l.type ?? "", area: l.area ?? "", comp: platformsText(l), next: nextText(l), nextTone: nextTone(l), days: a.days, ageTone: a.tone, noNext: needsNext(l), stage: l.stage, phone: l.phone ?? "", heat: l.heat, contact: l.contact_name ?? "", seen: seenText(l) };
    });
    const cols = STAGES.filter((s) => s.k !== "paying").map(({ k, l, max }) => ({ k, l, max }));
    return (
      <>
        <p className="meta lb-help"><Icon n="info" s={15} /><span>Σύρε μια κάρτα σε άλλη στήλη ή πάτα το κουμπί με το επόμενο στάδιο. Η ένδειξη «μέρες εδώ» γίνεται πορτοκαλί ή κόκκινη όταν ένα lead κολλάει.</span></p>
        {pool ? <Link className="lb-pool" href={`/diaxeirisi/leads?vw=lista&stadio=vasi${sp.per ? `&per=${encodeURIComponent(sp.per)}` : ""}`}><Icon n="users" s={18} /><span><b>{pool} επιχειρήσεις στη βάση</b><small>Δεν ξεκίνησαν, γι’ αυτό δεν είναι στον πίνακα</small></span><span className="lb-pool-go">Λίστα <Icon n="chevron" s={14} /></span></Link> : null}
        <LeadBoard cols={[...cols, { k: "paying", l: "Πελάτης", max: 0 }]} cards={cards} />
      </>
    );
  }

  function SalesList({ rows }: { rows: Lead[] }) {
    const shown = rows.slice(0, 300);
    return (
      <>
        <p className="meta crm-count">{rows.length} leads{rows.length > shown.length ? ` · εμφανίζονται τα πρώτα ${shown.length}, βάλε φίλτρο για τα υπόλοιπα` : ""}</p>
        <ul className="ld-list">
          {shown.map((l) => (
            <li key={l.id}>
              <Link href={`/diaxeirisi/leads/${l.id}`} className="panel">
                <div className="ld-row"><b>{l.name}</b><StageBadge k={l.stage} /></div>
                <Facts l={l} phone />
                <div className="ld-badges"><HeatBadge k={l.heat} /><Next l={l} /><Age l={l} /><Comp l={l} /></div>
                {l.do_not_contact ? <span className="crm-warn"><Icon n="phoneoff" s={14} /> Όχι επικοινωνία</span> : null}
              </Link>
            </li>
          ))}
        </ul>
        {!rows.length ? (all.length ? <Empty i="search" title="Κανένα lead με αυτά τα κριτήρια" /> : <Empty i="userplus" title="Δεν υπάρχουν leads ακόμα"><Link href="/diaxeirisi/leads/neo">Πρόσθεσε το πρώτο</Link> ή κάνε εισαγωγή από λίστα.</Empty>) : null}
      </>
    );
  }

  // List grouped by area or business type: one collapsible block per group with its own totals.
  function GroupedList({ rows, by, href }: { rows: Lead[]; by: string; href: (o?: Record<string, string>) => string }) {
    const m = new Map<string, { l: string; ls: Lead[] }>();
    for (const l of rows) {
      const k = by === "perioxi" ? areaKey(l.area) : (l.type ?? "");
      const g = m.get(k) ?? { l: k ? (by === "perioxi" ? l.area!.trim() : l.type!) : by === "perioxi" ? "Χωρίς περιοχή" : "Χωρίς τύπο", ls: [] };
      g.ls.push(l); m.set(k, g);
    }
    const groups = [...m].sort(([ka, a], [kb, b]) => (!ka ? 1 : !kb ? -1 : b.ls.length - a.ls.length || a.l.localeCompare(b.l, "el")));
    return (
      <>
        <p className="meta crm-count">{rows.length} leads σε {groups.length} {by === "perioxi" ? "περιοχές" : "τύπους"}</p>
        <div className="pl-groups">
          {groups.map(([k, g], i) => {
            const c = (f: (l: Lead) => boolean) => g.ls.filter(f).length;
            const openLs = g.ls.filter((l) => isOpen(l.stage));
            return (
              <details key={k || "-"} className="panel pl-g" open={groups.length <= 3 || i === 0}>
                <summary>
                  <span className="pl-gh"><Icon n={by === "perioxi" ? "pin" : "store"} s={16} /> <b>{g.l}</b> <small>{g.ls.length}</small></span>
                  <span className="crm-nums">
                    {c(isPool) ? <span>{c(isPool)} στη βάση</span> : null}{c((l) => !isPool(l)) ? <span>{c((l) => !isPool(l))} leads</span> : null}
                    {c((l) => l.stage === "attempt" || l.stage === "contacted") ? <span>{c((l) => l.stage === "attempt" || l.stage === "contacted")} σε επαφή</span> : null}
                    {c((l) => l.stage === "signed" || l.stage === "active") ? <span className="am-g">{c((l) => l.stage === "signed" || l.stage === "active")} στο Tutumu</span> : null}
                    {c((l) => l.stage === "paying") ? <span className="am-g">{c((l) => l.stage === "paying")} πελάτες</span> : null}
                    {c((l) => l.heat === "hot") ? <span>{c((l) => l.heat === "hot")} ζεστά</span> : null}
                  </span>
                </summary>
                <div className="row pl-gact">
                  {k ? <Link className="btn ghost sm" href={href(by === "perioxi" ? { per: k, gr: "" } : { typ: k, gr: "" })}><Icon n="funnel" s={15} /> Μόνο αυτά</Link> : null}
                  {by === "perioxi" && k && openLs.length > 1 ? <a className="btn ghost sm" href={routeLink(openLs)} target="_blank" rel="noopener"><Icon n="map" s={15} /> Διαδρομή</a> : null}
                </div>
                <ul className="ld-mini">
                  {g.ls.slice(0, 100).map((l) => (
                    <li key={l.id}>
                      <Link href={`/diaxeirisi/leads/${l.id}`}><b>{l.name}</b> <StageBadge k={l.stage} /></Link>
                      {by === "typos" && l.area ? <Fact i="pin">{l.area}</Fact> : by === "perioxi" && l.type ? <Fact i="store">{l.type}</Fact> : null}
                      <HeatBadge k={l.heat} /><Next l={l} />
                    </li>
                  ))}
                </ul>
                {g.ls.length > 100 ? <p className="meta">…και {g.ls.length - 100} ακόμα. Πάτα «Μόνο αυτά».</p> : null}
              </details>
            );
          })}
        </div>
        {!rows.length ? <Empty i="search" title="Κανένα lead με αυτά τα κριτήρια" /> : null}
      </>
    );
  }

  function SalesMap({ rows, href }: { rows: Lead[]; href: (o?: Record<string, string>) => string }) {
    const by = new Map<string, Lead[]>();
    for (const l of rows) { const k = areaKey(l.area); if (k) (by.get(k) ?? by.set(k, []).get(k)!).push(l); }
    const bizBy = new Map<string, typeof bizOut>();
    for (const b of bizOut) { const k = areaKey(b.area); if (k) (bizBy.get(k) ?? bizBy.set(k, []).get(k)!).push(b); }
    const filtered = Object.values({ q: sp.q, stadio: sp.stadio, th: sp.th, pl: sp.pl, typ: sp.typ }).some(Boolean);
    const keys = new Set([...by.keys(), ...(filtered ? [] : bizBy.keys())]);
    const list = [...keys].map((k) => {
      const ls = by.get(k) ?? [];
      const c = (f: (l: Lead) => boolean) => ls.filter(f).length;
      const gg = geo.get(k);
      return {
        key: k, name: gg?.name ?? ls[0]?.area?.trim() ?? k, lat: gg?.lat ?? null, lon: gg?.lon ?? null, total: ls.length, ls,
        pool: c(isPool), leads: c((l) => !isPool(l)), work: c((l) => l.stage === "attempt" || l.stage === "contacted"), onT: c((l) => l.stage === "signed" || l.stage === "active"),
        paying: c((l) => l.stage === "paying"), lost: c((l) => l.stage === "lost"), biz: bizBy.get(k)?.length ?? 0, bl: bizBy.get(k) ?? [], won: 0, den: 0,
      };
    }).map((a) => {
      // On Tutumu = signed/active/paying leads; active businesses that are not leads (older sign-ups) count on top.
      const inLeads = a.onT + a.paying, extra = a.biz;
      return { ...a, won: inLeads + extra, den: a.total + extra };
    }).sort((a, b) => b.den - a.den || b.won - a.won);
    // One boundary is drawn once: when two areas fall in the same one (Κυψέλη and Αθήνα in «Δήμος Αθηναίων»), the area whose name it carries keeps it.
    const owner = new Map<string, string>();
    for (const a of list) {
      const n = geo.get(a.key)?.shape_name; if (!n) continue;
      const cur = owner.get(n);
      if (!cur || (!areaKey(n).includes(cur) && areaKey(n).includes(a.key))) owner.set(n, a.key);
    }
    const shapeOf = (k: string) => { const g = geo.get(k); return g?.shape && g.shape_name && owner.get(g.shape_name) === k ? g.shape : null; };
    const onRank = (l: Lead) => (l.stage === "paying" ? 0 : l.stage === "active" ? 1 : l.stage === "signed" ? 2 : l.stage === "lost" ? 9 : isPool(l) ? 5 : 3);
    const onMap = list.filter((a) => a.lat !== null && a.lon !== null).map((a) => ({
      key: a.key, name: a.name, lat: a.lat!, lon: a.lon!, shape: shapeOf(a.key), total: a.total, pool: a.pool, leads: a.leads, work: a.work, onT: a.onT, paying: a.paying, lost: a.lost, biz: a.biz, won: a.won, den: a.den,
      list: [...a.ls].sort((x, y) => onRank(x) - onRank(y) || x.name.localeCompare(y.name, "el")).slice(0, 25)
        .map((l) => ({ id: l.id, name: l.name, stage: isPool(l) ? "Βάση" : STAGE_L[l.stage], on: ["signed", "active", "paying"].includes(l.stage) }))
        .concat(a.bl.map((b) => ({ id: "", href: b.slug ? `/epixeiriseis/${b.slug}` : "/diaxeirisi/epixeiriseis", name: b.name, stage: "Στο Tutumu (όχι lead)", on: true }))),
    }));
    const missing = list.filter((a) => !geo.has(a.key));
    const noShape = list.filter((a) => a.lat !== null && !geo.get(a.key)?.shape_at);
    const notFound = list.filter((a) => geo.has(a.key) && a.lat === null);
    const listHref = href({ vw: "lista", per: "" });
    return (
      <>
        <p className="meta lb-help"><Icon n="info" s={15} /> Κάθε περιοχή χρωματίζεται στα όριά της και ο κύκλος της γράφει πόσες επιχειρήσεις της είναι στο Tutumu από όλες (με τα φίλτρα σου). Όσο μεγαλύτερος, τόσο περισσότερες επιχειρήσεις· το χρώμα δείχνει πόσο κοντά είμαστε να μπουν όλες. Πάτα έναν κύκλο για τις επιχειρήσεις.</p>
        <AreaMap areas={onMap} listHref={listHref} />
        <div className="am-key" aria-hidden="true">{COVER.map(([c, t]) => <span key={c}><i className={`am-dot ${c}`} /> {t}</span>)}</div>
        {missing.length || noShape.length ? (
          <form action={locateAreas} className="ld-nonext-bar"><Pending /><input type="hidden" name="back" value={href()} />
            <Icon n="alert" s={18} /> <span>{missing.length ? <><b>{missing.length} περιοχές δεν είναι ακόμα στον χάρτη</b> ({missing.slice(0, 4).map((a) => a.name).join(", ")}{missing.length > 4 ? "…" : ""}).</> : <><b>{noShape.length} περιοχές χωρίς όρια</b> ({noShape.slice(0, 4).map((a) => a.name).join(", ")}{noShape.length > 4 ? "…" : ""}).</>}</span>
            <GeoFill total={missing.length + noShape.length} />
          </form>
        ) : null}
        <section className="panel">
          <H i="pin" n={list.length}>Ανά περιοχή</H>
          <div className="tbl-wrap"><table className="am-tbl">
            <thead><tr><th>Περιοχή</th><th>Κάλυψη</th><th title="Επιχειρήσεις της βάσης που δεν ξεκίνησες">Βάση</th><th title="Μπήκαν στο pipeline">Leads</th><th className="am-x">Σε επαφή</th><th>Στο Tutumu</th><th className="am-x">Πελάτες</th><th></th></tr></thead>
            <tbody>{list.map((a) => (
              <tr key={a.key}>
                <td><Link href={href({ vw: "lista", per: a.key })}>{a.name}</Link>{a.lat === null ? <small className="meta"> · όχι στον χάρτη</small> : null}</td>
                <td><span className={`am-cov ${coverTone(a.won, a.den)}`}><b>{a.won}/{a.den}</b><i><i style={{ width: `${a.den ? Math.round((100 * a.won) / a.den) : 0}%` }} /></i></span></td>
                <td>{a.pool || "—"}</td><td><b>{a.leads || "—"}</b></td><td className="am-x">{a.work || "—"}</td><td>{a.onT + a.biz ? <span className="am-g">{Math.max(a.onT, a.biz)}</span> : "—"}</td><td className="am-x">{a.paying || "—"}</td>
                <td>{a.ls.length > 1 ? <a className="btn ghost sm" href={routeLink(a.ls.filter((l) => isOpen(l.stage)).length > 1 ? a.ls.filter((l) => isOpen(l.stage)) : a.ls)} target="_blank" rel="noopener" aria-label={`Διαδρομή στην περιοχή ${a.name}`}><Icon n="map" s={15} /></a> : null}</td>
              </tr>
            ))}</tbody>
          </table></div>
          {notFound.length ? <p className="meta">Δεν βρέθηκαν στον χάρτη: {notFound.map((a) => a.name).join(", ")}. Διόρθωσε την περιοχή στο lead.</p> : null}
          <p className="meta">«Διαδρομή» ανοίγει τους Χάρτες Google με έως 10 ανοιχτά leads της περιοχής.</p>
        </section>
      </>
    );
  }

  async function Reports() {
    const period = PERIODS.some(([k]) => k === sp.p) ? sp.p ?? "" : "";
    const since = period ? addDays(now, -Number(period)) : "";
    const rows = since ? all.filter((l) => l.created_at.slice(0, 10) >= since) : all;
    const c = conversions(rows);
    const payIds = new Set(rows.filter((l) => l.stage === "paying").map((l) => l.id));
    const { data: subs } = payIds.size ? await supabase.from("subscription_items").select("lead_id, kind, price, discount_pct, ended_on").neq("kind", "once").is("ended_on", null) : { data: [] };
    const { data: paidRows } = await supabase.from("payments").select("amount, paid_on, due_on").or(`paid_on.not.is.null,due_on.lt.${now}`);
    const paidIn = ((paidRows ?? []) as { amount: number; paid_on: string | null; due_on: string }[]);
    const collected = paidIn.filter((p) => p.paid_on && (!since || p.paid_on >= since)).reduce((a, p) => a + Number(p.amount), 0);
    const overdue = paidIn.filter((p) => !p.paid_on).reduce((a, p) => a + Number(p.amount), 0);
    const arr = yearly(((subs ?? []) as (SubItem & { lead_id: string })[]).filter((x) => payIds.has(x.lead_id)));
    const { data: ev } = rows.length
      ? { data: await fetchAll((a, b) => supabase.from("lead_events").select("lead_id, from_stage, to_stage, at").eq("kind", "stage").order("at").order("id").range(a, b)) }
      : { data: [] };
    const st = stageStats(rows, (ev ?? []) as StageEvent[]);
    const lost = rows.filter((l) => l.stage === "lost");
    const reasons = LOST_REASONS.map(([k, l]) => ({ k, l, n: lost.filter((x) => (x.lost_code ?? "other") === k).length })).filter((r) => r.n).sort((a, b) => b.n - a.n);
    const maxR = Math.max(1, ...reasons.map((r) => r.n));
    const src = bySource(rows);
    const comp = [["none", "Σε καμία"] as [string, string], ...PLATFORMS].map(([k, t]) => {
      const ls = rows.filter((l) => (k === "none" ? !l.platforms?.length : l.platforms?.includes(k)));
      const c2 = conversions(ls);
      return { k, t, ...c2 };
    }).filter((r) => r.n);
    const days = (d: number | null) => (d === null ? "—" : d < 1 ? "< 1 μέρα" : dd(Math.round(d)));
    return (
      <>
        <div className="chips crm-chips" role="group" aria-label="Περίοδος">{PERIODS.map(([k, l]) => <Link key={k} href={`/diaxeirisi/leads?v=anafores${k ? `&p=${k}` : ""}`} className={`chip${period === k ? " on" : ""}`}>{l}</Link>)}</div>
        <section className="panel">
          <H i="funnel">Ανά στάδιο</H>
          <p className="meta">Leads που μπήκαν {since ? `από ${fmtDate(since)}` : "συνολικά"}: πόσα έφτασαν σε κάθε στάδιο, πόσα πέρασαν στο επόμενο και πόσο έμειναν.</p>
          <div className="adm-coh-w">
            <table className="ld-tbl">
              <thead><tr><th>Στάδιο</th><th className="n">Έφτασαν</th><th className="n">Πέρασαν στο επόμενο</th><th className="n">Μέσος χρόνος</th></tr></thead>
              <tbody>{st.map((r) => (
                <tr key={r.k}>
                  <td><StageBadge k={r.k} /></td>
                  <td className="n"><b>{r.reached}</b></td>
                  <td className="n">{r.conv === null ? "—" : <><span className="ld-bar" style={{ ["--w" as string]: `${r.conv}%` }} aria-hidden /> {r.conv}%</>}</td>
                  <td className="n">{r.k === "paying" ? "—" : days(r.avgDays)}{r.n ? <small className="meta"> ({r.n})</small> : null}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="meta ld-sum"><Icon n="trophy" s={15} /> Από lead σε εγγραφή: <b>{pct(c.signed, c.n)}%</b> · σε πελάτη που πληρώνει: <b>{pct(c.paying, c.n)}%</b> · χάθηκαν {c.lost} · έσοδα συνδρομών <b>{eur(arr)}</b>/χρόνο · εισπράχθηκαν <b>{eur(collected)}</b>{overdue ? <> · σε καθυστέρηση <b>{eur(overdue)}</b></> : null}</p>
        </section>

        <section className="panel">
          <H i="globe">Ανά πηγή</H>
          <p className="meta">Μετράει ποια πηγή φέρνει επιχειρήσεις που ενεργοποιούνται, όχι μόνο leads.</p>
          {src.length ? (
            <div className="adm-coh-w">
              <table className="ld-tbl">
                <thead><tr><th>Πηγή</th><th className="n">Leads</th><th className="n">Επικοινωνία</th><th className="n">Εγγραφή</th><th className="n">Σε χρήση</th><th className="n">Πελάτες</th><th className="n">% σε χρήση</th></tr></thead>
                <tbody>{src.map((r) => <tr key={r.source}><td><Fact i={SOURCE_ICON[r.source] ?? "tag"}>{r.source}</Fact></td><td className="n">{r.n}</td><td className="n">{r.contacted}</td><td className="n">{r.signed}</td><td className="n"><b>{r.active}</b></td><td className="n">{r.paying}</td><td className="n">{r.live}%</td></tr>)}</tbody>
              </table>
            </div>
          ) : <Empty i="chart" title="Δεν υπάρχουν δεδομένα ακόμα" />}
        </section>

        <section className="panel">
          <H i="store">Ανταγωνιστικές πλατφόρμες</H>
          <p className="meta">Όσοι είναι ήδη σε άλλη πλατφόρμα γράφονται ευκολότερα ή δυσκολότερα; Ένα lead μπορεί να μετράει σε πολλές γραμμές.</p>
          {comp.some((r) => r.k !== "none") ? (
            <div className="adm-coh-w">
              <table className="ld-tbl">
                <thead><tr><th>Πλατφόρμα</th><th className="n">Leads</th><th className="n">Εγγραφή</th><th className="n">Ενεργές</th><th className="n">Χάθηκαν</th><th className="n">% ενεργές</th></tr></thead>
                <tbody>{comp.map((r) => <tr key={r.k}><td>{r.t}</td><td className="n">{r.n}</td><td className="n">{r.signed}</td><td className="n"><b>{r.active}</b></td><td className="n">{r.lost}</td><td className="n">{pct(r.active, r.n)}%</td></tr>)}</tbody>
              </table>
            </div>
          ) : <Empty i="store" title="Κανένα lead δεν έχει σημειωμένη ανταγωνιστική πλατφόρμα" />}
        </section>

        <section className="panel">
          <H i="x" tone="red" n={lost.length}>Γιατί χάνονται</H>
          {reasons.length ? (
            <ul className="ld-reasons">{reasons.map((r) => <li key={r.k}><span>{r.l}</span><span className="ld-bar" style={{ ["--w" as string]: `${(r.n / maxR) * 100}%` }} aria-hidden /><b>{r.n}</b></li>)}</ul>
          ) : <Empty i="check" title="Κανένα χαμένο lead σε αυτή την περίοδο" />}
        </section>
      </>
    );
  }
}
