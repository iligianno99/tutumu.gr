import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import DateInput from "@/components/DateInput";
import {
  LEAD_COLS, LOST, LOST_REASONS, PLATFORMS, SOURCE_ICON, platformsText, STAGES, STAGE_ICON, aging, areaKey, bySource, contactLinks, conversions, isOpen, isPool, heatRank, HEATS, mapsLink, routeLink, stageStats,
  type Lead, type StageEvent,
} from "@/lib/leads";
import { addDays } from "@/lib/bookings";
import { fmtDate, today } from "@/lib/cars";
import { quickOutcome, setNext, syncBrevo } from "./actions";
import LeadBoard, { type BoardCard } from "./LeadBoard";
import DealBoard, { type DealCard } from "./DealBoard";
import { dealOutcome, healthNext, healthUpsell } from "./dealActions";
import { DEAL_COLS, DEAL_PRODUCTS, DEAL_STAGES, HEALTH, PIPES, dealAmount, dealName, dealStageL, healthAction, isDealOpen, type Deal, type Health, type Pipe } from "@/lib/deals";
import Playbooks from "./Playbooks";
import { Empty, Fact, H, HeatBadge, StageBadge } from "./Bits";
import type { IconName } from "@/components/Icon";
import "../../garage.css";
import "../../epixeirisi/biz.css";
import "../admin.css";

export const metadata: Metadata = { title: "CRM" };

type SP = { pipe?: string; pl?: string; v?: string; q?: string; stadio?: string; p?: string; ok?: string; error?: string; ola?: string; th?: string; c?: string };
const VIEWS: [string, string, IconName][] = [["pipeline", "Pipeline", "kanban"], ["simera", "Σήμερα", "sun"], ["ygeia", "Υγεία", "gauge"], ["lista", "Λίστα", "list"], ["perioxes", "Περιοχές", "map"], ["anafores", "Αναφορές", "chart"], ["senaria", "Σενάρια", "book"]];
const PERIODS: [string, string][] = [["", "Όλα"], ["30", "30 ημέρες"], ["90", "90 ημέρες"]];
const OKS: Record<string, string> = {
  deleted: "Το lead διαγράφηκε.", noanswer: "Καταγράφηκε: δεν απάντησε. Ξανά την επόμενη εργάσιμη.", tomorrow: "Μετατέθηκε για την επόμενη εργάσιμη.",
  week: "Μετατέθηκε για σε μία εβδομάδα.", deal_new: "Η ευκαιρία αποθηκεύτηκε.", health_next: "Μπήκε στο «Σήμερα» με την προτεινόμενη ενέργεια.", next: "Η επόμενη ενέργεια αποθηκεύτηκε.", batch_0: "Δεν έμεινε κανένα lead στη λίστα.",
};
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const eur = (n: number) => n.toLocaleString("el-GR", { style: "currency", currency: "EUR" });
const dd = (n: number) => `${n} ${n === 1 ? "μέρα" : "μέρες"}`;

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const now = today(), ms = Date.now();
  const view = VIEWS.some(([k]) => k === sp.v) ? sp.v! : "pipeline";
  const supabase = await createClient();
  const { data } = await supabase.from("leads").select(LEAD_COLS).order("created_at", { ascending: false }).limit(2000);
  const all = (data ?? []) as Lead[];
  const open = all.filter((l) => isOpen(l.stage));
  const due = all.filter((l) => l.next_at && l.next_at <= now && l.stage !== "paying").sort((a, b) => a.next_at!.localeCompare(b.next_at!) || a.created_at.localeCompare(b.created_at));
  const noNext = open.filter((l) => !l.next_at && !isPool(l));
  // Renewal / Upselling deals (renewals open on their own 45 days before the paid period ends) and customer health.
  await supabase.rpc("crm_sync");
  const [{ data: dl }, { data: hl }] = await Promise.all([
    supabase.from("deals").select(DEAL_COLS).or(`closed_at.is.null,closed_at.gte.${addDays(now, -90)}`).order("created_at", { ascending: false }).limit(1000),
    supabase.rpc("admin_business_health"),
  ]);
  const deals = (dl ?? []) as Deal[];
  const health = ((hl ?? []) as Health[]).filter((h) => !h.is_test && h.status !== "rejected");
  const leadById = new Map(all.map((l) => [l.id, l]));
  const healthByLead = new Map(health.filter((h) => h.lead_id).map((h) => [h.lead_id!, h]));
  const openDeals = deals.filter((d) => isDealOpen(d.stage));
  const dealsDue = openDeals.filter((d) => d.next_at && d.next_at <= now).sort((a, b) => a.next_at!.localeCompare(b.next_at!));
  const risk = health.filter((h) => h.level === "risk");
  const pipe: Pipe = PIPES.some(([k]) => k === sp.pipe) ? sp.pipe as Pipe : "sales";

  const nextText = (l: Lead) => `${l.next_action || "Επόμενη ενέργεια"}${l.next_at ? ` · ${l.next_at === now ? "σήμερα" : fmtDate(l.next_at)}` : ""}`;
  const nextTone = (l: Lead) => (l.next_at && l.next_at < now ? "late" : l.next_at === now ? "today" : "");
  const Next = ({ l }: { l: Lead }) => isPool(l) ? null : isOpen(l.stage) && !l.next_at ? <span className="ld-nonext">Χωρίς επόμενο βήμα</span>
    : l.next_at || l.next_action ? <span className={`ld-next ${nextTone(l)}`}><Icon n="cal" s={14} /> {nextText(l)}</span> : null;
  const Age = ({ l }: { l: Lead }) => { if (!isOpen(l.stage)) return null; const a = aging(l, ms); return <span className={`ld-age ${a.tone}`}><Icon n="clock" s={13} /> {a.days ? `${dd(a.days)} εδώ` : "σήμερα εδώ"}</span>; };
  const Facts = ({ l, phone = false }: { l: Lead; phone?: boolean }) => (l.type || l.area || l.contact_name || (phone && l.phone)) ? (
    <span className="ld-facts">
      {l.type ? <Fact i="store">{l.type}</Fact> : null}{l.area ? <Fact i="pin">{l.area}</Fact> : null}
      {l.contact_name ? <Fact i="user">{l.contact_name}</Fact> : null}{phone && l.phone ? <Fact i="phone">{l.phone}</Fact> : null}
    </span>) : null;
  const Comp = ({ l }: { l: Lead }) => l.platforms?.length ? <span className="ld-comp"><Icon n="store" s={13} /> Σε: {platformsText(l)}</span> : null;
  const bv = /^brevo_(\d+)_(\d+)_(\d+)_(\d+)_(\d+)_(\d+)_(\d+)$/.exec(sp.ok ?? "");
  const okMsg = bv ? `Brevo${sp.c ? ` «${sp.c}»` : ""}: ελέγχθηκαν ${bv[1]} · άνοιξαν ${bv[2]} · πάτησαν ${bv[3]}. Έγιναν Κανονικό ${bv[4]}, Ζεστό ${bv[5]}${+bv[6] ? `, διαγράφηκαν ${bv[6]}` : ""}${+bv[7] ? `, γύρισαν πίσω ${bv[7]}` : ""}.` : sp.ok ? OKS[sp.ok] ?? (/^batch_\d+$/.test(sp.ok) ? `Ξεκίνησαν ${sp.ok.slice(6)} leads: είναι παρακάτω, για σήμερα.` : undefined) ?? (/^\d+(_\d+)?$/.test(sp.ok) ? `Προστέθηκαν ${sp.ok.split("_")[0]} leads.${sp.ok.includes("_") ? ` Παραλείφθηκαν ${sp.ok.split("_")[1]} που υπήρχαν ήδη.` : ""}` : undefined) : undefined;

  return (
    <>
      <div className="ld-top"><h1>CRM</h1><div className="row" style={{ gap: 8, flexWrap: "wrap" }}><form action={syncBrevo} style={{ margin: 0 }}><Pending /><button className="btn ghost sm" title="Από την πιο πρόσφατη καμπάνια: όσοι άνοιξαν γίνονται Κανονικό, όσοι πάτησαν το link Ζεστό"><Icon n="redo" s={18} /> Συγχρονισμός Brevo</button></form><Link className="btn ghost sm" href="/diaxeirisi/leads/eisagogi"><Icon n="list" s={18} /> Εισαγωγή</Link><Link className="btn sm" href="/diaxeirisi/leads/neo"><Icon n="plus" s={18} /> Νέο lead</Link></div></div>
      <Notice error={sp.error} info={okMsg} />
      <nav className="ld-tabs" aria-label="Προβολή">
        {VIEWS.map(([k, l, ic]) => (
          <Link key={k} href={k === "pipeline" ? "/diaxeirisi/leads" : `/diaxeirisi/leads?v=${k}`} className={view === k ? "on" : ""} aria-current={view === k ? "page" : undefined}>
            <Icon n={ic} s={17} /> {l}{k === "simera" && due.length + noNext.length + dealsDue.length ? <small>{due.length + noNext.length + dealsDue.length}</small> : k === "ygeia" && risk.length ? <small className="hl-n">{risk.length}</small> : null}
          </Link>
        ))}
      </nav>

      {view === "simera" ? <Today /> : view === "ygeia" ? <HealthView /> : view === "pipeline" ? <><PipeSwitch />{pipe === "sales" ? <Board /> : <Deals p={pipe} />}</> : view === "lista" ? <List /> : view === "perioxes" ? <Areas /> : view === "senaria" ? <><p className="meta lb-help"><Icon n="info" s={15} /> Σενάρια για κλήσεις, μηνύματα και επισκέψεις. Μέσα σε κάθε lead εμφανίζονται με το όνομα και τη σελίδα του συμπληρωμένα.</p><Playbooks /></> : <Reports />}
    </>
  );

  function Today() {
    const upcoming = open.filter((l) => l.next_at && l.next_at > now && l.next_at <= addDays(now, 7)).sort((a, b) => a.next_at!.localeCompare(b.next_at!));
    const stuck = open.filter((l) => aging(l, ms).tone === "late" && !due.includes(l));
    return (
      <>
        <section className="panel">
          <H i="sun" n={due.length}>Για σήμερα</H>
          {due.length ? (
            <ul className="ld-today">
              {due.slice(0, 40).map((l) => {
                const late = Math.round((Date.parse(now) - Date.parse(l.next_at!)) / 86400000);
                const c = contactLinks(l);
                return (
                  <li key={l.id}>
                    <div className="ld-row"><Link href={`/diaxeirisi/leads/${l.id}`}><b>{l.name}</b></Link><StageBadge k={l.stage} /></div>
                    <span className={`ld-next ${late > 0 ? "late" : "today"}`}><Icon n="cal" s={14} /> {l.next_action || "Επικοινωνία"}{late > 0 ? ` · ${dd(late)} καθυστέρηση` : " · σήμερα"}</span>
                    <Facts l={l} /><span className="ld-badges"><HeatBadge k={l.heat} /><Comp l={l} /></span>
                    <div className="ld-qa">
                      {!l.do_not_contact && c.call ? <a className="btn ghost sm" href={c.call}><Icon n="phone" s={16} /> Κλήση</a> : null}
                      {!l.do_not_contact && c.viber ? <a className="btn ghost sm" href={c.viber}><Icon n="chat" s={16} /> Viber</a> : null}
                      <Link className="btn sm ok" href={`/diaxeirisi/leads/${l.id}#log`}><Icon n="check" s={16} /> Μιλήσαμε</Link>
                      {([["noanswer", "Δεν σήκωσε", "phoneoff"], ["tomorrow", "Αύριο", "redo"], ["week", "+1 εβδομάδα", "cal"]] as const).map(([o, t, ic]) => (
                        <form key={o} action={quickOutcome}><Pending /><input type="hidden" name="id" value={l.id} /><input type="hidden" name="o" value={o} /><button className={`btn ghost sm${o === "noanswer" ? " ld-noans" : ""}`}><Icon n={ic} s={16} /> {t}</button></form>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : open.length ? <Empty i="check" title="Τίποτα για σήμερα">Καμία ενέργεια δεν λήγει σήμερα. Νέα leads που δεν έχεις ξεκινήσει θα βρεις στις <Link href="/diaxeirisi/leads?v=perioxes">Περιοχές</Link> ή στη <Link href="/diaxeirisi/leads?v=lista&stadio=new">Λίστα</Link>.</Empty>
            : <Empty i="userplus" title="Δεν υπάρχουν leads ακόμα">Πρόσθεσε την πρώτη επιχείρηση που θέλεις να φέρεις στο Tutumu. <Link href="/diaxeirisi/leads/neo">Νέο lead</Link></Empty>}
          {due.length > 40 ? <p className="meta">Και {due.length - 40} ακόμα.</p> : null}
        </section>

        {dealsDue.length ? (
          <section className="panel">
            <H i="redo" n={dealsDue.length}>Ανανεώσεις και upselling για σήμερα</H>
            <ul className="ld-today">
              {dealsDue.slice(0, 30).map((d) => {
                const l = leadById.get(d.lead_id);
                const late = Math.round((Date.parse(now) - Date.parse(d.next_at!)) / 86400000);
                const c = l ? contactLinks(l) : null;
                return (
                  <li key={d.id}>
                    <div className="ld-row"><Link href={`/diaxeirisi/leads/${d.lead_id}?deal=${d.id}#deals`}><b>{l?.name ?? "Lead"}</b></Link><DealBadge d={d} /></div>
                    <span className={`ld-next ${late > 0 ? "late" : "today"}`}><Icon n="cal" s={14} /> {d.next_action || "Επικοινωνία"}{late > 0 ? ` · ${dd(late)} καθυστέρηση` : " · σήμερα"}</span>
                    <span className="ld-facts"><Fact i="tag">{dealName(d)}</Fact>{d.amount ? <Fact i="euro">{dealAmount(d)}</Fact> : null}{d.due_at ? <Fact i="flag">λήξη {fmtDate(d.due_at)}</Fact> : null}</span>
                    <div className="ld-qa">
                      {l && !l.do_not_contact && c?.call ? <a className="btn ghost sm" href={c.call}><Icon n="phone" s={16} /> Κλήση</a> : null}
                      <Link className="btn sm ok" href={`/diaxeirisi/leads/${d.lead_id}?deal=${d.id}#deals`}><Icon n="check" s={16} /> Ενημέρωση</Link>
                      {([["tomorrow", "Αύριο", "redo"], ["week", "+1 εβδομάδα", "cal"]] as const).map(([o, t, ic]) => (
                        <form key={o} action={dealOutcome}><Pending /><input type="hidden" name="id" value={d.id} /><input type="hidden" name="o" value={o} /><input type="hidden" name="from" value="simera" /><button className="btn ghost sm"><Icon n={ic} s={16} /> {t}</button></form>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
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

        {upcoming.length ? (
          <section className="panel">
            <H i="cal" n={upcoming.length}>Επόμενες 7 μέρες</H>
            <ul className="ld-mini">{upcoming.map((l) => <li key={l.id}><Link href={`/diaxeirisi/leads/${l.id}`}><b>{l.name}</b> <Next l={l} /></Link></li>)}</ul>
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
    const sum = (xs: Deal[]) => xs.reduce((a, d) => a + Number(d.amount ?? 0) * (d.monthly ? 1 : 0), 0);
    const onceSum = (xs: Deal[]) => xs.reduce((a, d) => a + Number(d.amount ?? 0) * (d.monthly ? 0 : 1), 0);
    const openMine = mine.filter((d) => isDealOpen(d.stage));
    // Upselling ideas: healthy businesses with a lead and no open upsell; renewals: customers without a renewal date
    const ideas = p === "upsell" ? health.filter((h) => h.level === "good" && h.lead_id && !openMine.some((d) => d.lead_id === h.lead_id)) : [];
    const noDate = p === "renewal" ? all.filter((l) => l.stage === "paying" && !l.renews_at) : [];
    return (
      <>
        <p className="meta lb-help"><Icon n="info" s={15} /> {p === "renewal"
          ? "Κάθε πελάτης μπαίνει εδώ μόνος του 45 μέρες πριν λήξει η περίοδος που πλήρωσε. «Ανανεώθηκε» μεταφέρει τη λήξη στην επόμενη περίοδο· «Δεν ανανέωσε» (από τη σελίδα του lead, με λόγο) τον βγάζει από τους πελάτες."
          : "Πρόσθετα και αναβαθμίσεις σε επιχειρήσεις που ήδη χρησιμοποιούν το Tutumu. Όταν κερδηθεί ένα μηνιαίο πρόσθετο, το ποσό προστίθεται στο μηνιαίο του πελάτη."}</p>
        <div className="crm-nums deal-nums">
          <span><Icon n="kanban" s={15} /> <b>{openMine.length}</b> ανοιχτές</span>
          {sum(openMine) ? <span><Icon n="euro" s={15} /> <b>{eur(sum(openMine))}</b>/μήνα σε εξέλιξη</span> : null}
          <span><Icon n="check" s={15} /> <b>{won.length}</b> {p === "renewal" ? "ανανεώθηκαν" : "κερδήθηκαν"} (90 ημ.){sum(won) || onceSum(won) ? ` · ${[sum(won) ? `${eur(sum(won))}/μήνα` : "", onceSum(won) ? eur(onceSum(won)) : ""].filter(Boolean).join(" + ")}` : ""}</span>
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
                  <select name="product" aria-label="Τι να του προτείνεις" defaultValue="messages">{DEAL_PRODUCTS.map((x) => <option key={x.k} value={x.k}>{x.l}{x.amount ? ` · ${eur(x.amount)}${x.monthly ? "/μήνα" : ""}` : ""}</option>)}</select>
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
                        <form action={healthNext}><Pending /><input type="hidden" name="lead_id" value={h.lead_id} /><input type="hidden" name="next_action" value={act} /><input type="hidden" name="why" value={h.reasons.join(" · ")} /><button className="btn sm"><Icon n="sun" s={16} /> Στο «Σήμερα»</button></form>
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

  function Board() {
    const th = HEATS.some(([k]) => k === sp.th) ? sp.th! : "";
    const onBoard = open.filter((l) => !isPool(l));
    const cards: BoardCard[] = onBoard.filter((l) => !th || l.heat === th).sort((x, y) => heatRank(x.heat) - heatRank(y.heat)).map((l) => {
      const a = aging(l, ms);
      return { id: l.id, name: l.name, type: l.type ?? "", area: l.area ?? "", comp: platformsText(l), next: isPool(l) ? "" : nextText(l), nextTone: nextTone(l), days: a.days, ageTone: a.tone, noNext: isOpen(l.stage) && !l.next_at && !isPool(l), stage: l.stage, phone: l.phone ?? "", heat: l.heat, contact: l.contact_name ?? "" };
    });
    const cols = STAGES.filter((s) => s.k !== "paying").map(({ k, l, max }) => ({ k, l, max }));
    const paying = all.filter((l) => l.stage === "paying"), lost = all.filter((l) => l.stage === "lost");
    return (
      <>
        <p className="meta lb-help"><Icon n="info" s={15} /> Σύρε μια κάρτα σε άλλη στήλη ή πάτα το κουμπί με το επόμενο στάδιο. Η ένδειξη «μέρες εδώ» γίνεται πορτοκαλί ή κόκκινη όταν ένα lead κολλάει.</p>
        <div className="chips crm-chips ld-heats" role="group" aria-label="Φίλτρο θερμοκρασίας">
          <Link href="/diaxeirisi/leads" className={`chip${!th ? " on" : ""}`}><Icon n="kanban" s={15} /> Όλα <small>{onBoard.length}</small></Link>
          {HEATS.map(([k, t, ic]) => <Link key={k} href={th === k ? "/diaxeirisi/leads" : `/diaxeirisi/leads?th=${k}`} className={`chip h-${k}${th === k ? " on" : ""}`}><Icon n={ic} s={15} /> {t} <small>{onBoard.filter((l) => l.heat === k).length}</small></Link>)}
        </div>
        <LeadBoard cols={[...cols, { k: "paying", l: "Πελάτης", max: 0 }]} cards={cards} />
        <div className="chips crm-chips">
          <Link className="chip" href="/diaxeirisi/leads?v=lista&stadio=paying"><Icon n="euro" s={15} /> Πελάτες <small>{paying.length}</small></Link>
          <Link className="chip" href="/diaxeirisi/leads?v=lista&stadio=lost"><Icon n="x" s={15} /> {LOST.l} <small>{lost.length}</small></Link>
        </div>
      </>
    );
  }

  function List() {
    const q = (sp.q ?? "").trim().toLowerCase();
    const stage = [...STAGES.map((s) => s.k), "lost", "open", "nonext"].includes(sp.stadio ?? "") ? sp.stadio! : "";
    const counts: Record<string, number> = Object.fromEntries([...STAGES, LOST].map((s) => [s.k, all.filter((l) => l.stage === s.k).length]));
    const pl = sp.pl === "any" || PLATFORMS.some(([k]) => k === sp.pl) ? sp.pl! : "";
    const th = HEATS.some(([k]) => k === sp.th) ? sp.th! : "";
    const rows = all.filter((l) => (!th || l.heat === th) && (!pl || (pl === "any" ? l.platforms?.length : l.platforms?.includes(pl))) && (!stage || (stage === "open" ? isOpen(l.stage) : stage === "nonext" ? isOpen(l.stage) && !l.next_at && !isPool(l) : l.stage === stage))
      && (!q || [l.name, l.area, l.contact_name, l.phone, l.email, l.type].some((v) => v?.toLowerCase().includes(q))));
    const href = (st: string, p = pl, h = th) => `/diaxeirisi/leads?v=lista${st ? `&stadio=${st}` : ""}${p ? `&pl=${p}` : ""}${h ? `&th=${h}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
    const inComp = all.filter((l) => l.platforms?.length).length;
    const plCount = (k: string) => all.filter((l) => l.platforms?.includes(k)).length;
    return (
      <>
        <form className="crm-tools" action="/diaxeirisi/leads">
          <input type="hidden" name="v" value="lista" />
          <label className="sr-only" htmlFor="q">Αναζήτηση</label>
          <input id="q" name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Όνομα, περιοχή, τηλέφωνο, email" />
          {stage ? <input type="hidden" name="stadio" value={stage} /> : null}
          {pl ? <input type="hidden" name="pl" value={pl} /> : null}
          {th ? <input type="hidden" name="th" value={th} /> : null}
          <button className="btn sm crm-apply"><Icon n="search" s={16} /> Αναζήτηση</button>
        </form>
        <div className="chips crm-chips">
          <Link href={href("")} className={`chip${!stage ? " on" : ""}`}><Icon n="list" s={15} /> Όλα <small>{all.length}</small></Link>
          <Link href={href("open")} className={`chip${stage === "open" ? " on" : ""}`}><Icon n="kanban" s={15} /> Ανοιχτά <small>{open.length}</small></Link>
          <Link href={href("nonext")} className={`chip${stage === "nonext" ? " on" : ""}${noNext.length ? " ld-chip-warn" : ""}`}><Icon n="alert" s={15} /> Χωρίς επόμενο βήμα <small>{noNext.length}</small></Link>
          {[...STAGES, LOST].map((s) => <Link key={s.k} href={href(s.k)} className={`chip${stage === s.k ? " on" : ""}`}><Icon n={STAGE_ICON[s.k]} s={15} /> {s.l} <small>{counts[s.k]}</small></Link>)}
        </div>
        <div className="chips crm-chips ld-heats" role="group" aria-label="Πόσο ζεστό">
          {HEATS.map(([k, t, ic]) => <Link key={k} href={href(stage, pl, th === k ? "" : k)} className={`chip h-${k}${th === k ? " on" : ""}`}><Icon n={ic} s={15} /> {t} <small>{all.filter((l) => l.heat === k).length}</small></Link>)}
        </div>
        {inComp ? (
          <div className="chips crm-chips ld-plchips" role="group" aria-label="Ανταγωνιστική πλατφόρμα">
            <Link href={href(stage, pl === "any" ? "" : "any")} className={`chip${pl === "any" ? " on" : ""}`}><Icon n="store" s={15} /> Σε ανταγωνιστή <small>{inComp}</small></Link>
            {PLATFORMS.filter(([k]) => plCount(k)).map(([k, t]) => <Link key={k} href={href(stage, pl === k ? "" : k)} className={`chip${pl === k ? " on" : ""}`}>{t} <small>{plCount(k)}</small></Link>)}
          </div>
        ) : null}
        <p className="meta crm-count">{rows.length} leads</p>
        <ul className="ld-list">
          {rows.map((l) => (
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

  function Areas() {
    const showAll = sp.ola === "1";
    const pool = showAll ? all : open;
    const groups = new Map<string, Lead[]>();
    for (const l of pool) { const k = areaKey(l.area); (groups.get(k) ?? groups.set(k, []).get(k)!).push(l); }
    const list = [...groups].sort(([ka, a], [kb, b]) => (!ka ? 1 : !kb ? -1 : b.length - a.length));
    return (
      <>
        <div className="chips crm-chips">
          <Link href="/diaxeirisi/leads?v=perioxes" className={`chip${!showAll ? " on" : ""}`}><Icon n="kanban" s={15} /> Ανοιχτά <small>{open.length}</small></Link>
          <Link href="/diaxeirisi/leads?v=perioxes&ola=1" className={`chip${showAll ? " on" : ""}`}><Icon n="list" s={15} /> Όλα <small>{all.length}</small></Link>
        </div>
        <p className="meta">Οργάνωσε τις επισκέψεις μιας μέρας στην ίδια περιοχή. «Διαδρομή» ανοίγει τους Χάρτες Google με έως 10 στάσεις.</p>
        <div className="ld-areas">
          {list.map(([k, ls]) => (
            <section key={k || "-"} className="panel">
              <div className="ld-h"><H i="pin" n={ls.length}>{k ? ls.find((l) => l.area)!.area : "Χωρίς περιοχή"}</H>
                {k && ls.length > 1 ? <a className="btn ghost sm" href={routeLink(ls)} target="_blank" rel="noopener"><Icon n="map" s={16} /> Διαδρομή</a> : null}</div>
              <ul className="ld-mini">
                {ls.map((l) => (
                  <li key={l.id}>
                    <Link href={`/diaxeirisi/leads/${l.id}`}><b>{l.name}</b> <StageBadge k={l.stage} /></Link>
                    {l.address || l.area ? <a className="ld-map" href={mapsLink(l)} target="_blank" rel="noopener" aria-label={`Χάρτης: ${l.name}`}><Icon n="pin" s={14} /> {l.address || "Χάρτης"}</a> : null}
                    <Next l={l} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {!list.length ? <Empty i="map" title="Δεν υπάρχουν leads ακόμα" /> : null}
      </>
    );
  }

  async function Reports() {
    const period = PERIODS.some(([k]) => k === sp.p) ? sp.p ?? "" : "";
    const since = period ? addDays(now, -Number(period)) : "";
    const rows = since ? all.filter((l) => l.created_at.slice(0, 10) >= since) : all;
    const c = conversions(rows);
    const { data: ev } = rows.length
      ? await supabase.from("lead_events").select("lead_id, from_stage, to_stage, at").eq("kind", "stage").order("at").limit(10000)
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
          <p className="meta ld-sum"><Icon n="trophy" s={15} /> Από lead σε εγγραφή: <b>{pct(c.signed, c.n)}%</b> · σε πελάτη που πληρώνει: <b>{pct(c.paying, c.n)}%</b> · χάθηκαν {c.lost} · μηνιαία έσοδα <b>{eur(c.mrr)}</b></p>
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
