import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import type { ReactNode } from "react";
import { BIZ_TYPES } from "@/lib/biz";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon, { type IconName } from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import CopyLink from "@/components/CopyLink";
import DateInput from "@/components/DateInput";
import { CONSENT, KINDS, KIND_ICON, KIND_L, LEAD_COLS, SOURCE_ICON, STAGE_ICON, platformsText, LOST_REASONS, RECONTACT, STAGES, STAGE_L, aging, contactLinks, socialLinks, isOpen, isPool, leadLink, pageLink, mapsLink, pitch, socialHandle, socialHandles, CRM_INBOX, stageIx, type Lead } from "@/lib/leads";
import { fmtDate, today } from "@/lib/cars";
import { archiveNext, deleteLead, linkBusiness, logContact, quickOutcome, setStage, skipNext, updateLead } from "../actions";
import LeadFields from "../LeadFields";
import { Fact, H } from "../Bits";
import LeadMessages, { type InboxRow } from "../meta/LeadMessages";
import HeatPick from "../HeatPick";
import HeatHint, { type HeatSuggestion } from "../HeatHint";
import SocialMsg from "../SocialMsg";
import Playbooks from "../Playbooks";
import { createDeal, updateDeal } from "../dealActions";
import { DEAL_COLS, DEAL_LOST_REASONS, DEAL_PRODUCTS, DEAL_STAGES, HEALTH, PLAN_PRICE, SUB_COLS, dealAmount, perL, renewalLines, yearly, type SubItem, dealName, dealStageL, eur, healthAction, isDealOpen, type Deal, type Health } from "@/lib/deals";
import { addDays } from "@/lib/bookings";
import { PAY_COLS, type Payment } from "@/lib/payments";
import Payments from "../Payments";
import "../../../garage.css";
import "../../../epixeirisi/biz.css";
import "../../admin.css";
import { NEEDS_Q, type BizNeedsRow } from "@/lib/bizNeeds";

export const metadata: Metadata = { title: "Lead" };

type SP = { ok?: string; error?: string; edit?: string; xathike?: string; neapliromi?: string; plirothike?: string; doseis?: string; allagi?: string; plironei?: string; deal?: string; neadeal?: string; h?: string };
const OKS: Record<string, string> = { pay_new: "Η πληρωμή αποθηκεύτηκε.", pay_paid: "Σημειώθηκε ως πληρωμένη.", pay_undo: "Η πληρωμή άνοιξε ξανά.", pay_split: "Χωρίστηκε σε δόσεις.", pay_saved: "Αποθηκεύτηκε.", pay_deleted: "Η πληρωμή διαγράφηκε.", new: "Το lead αποθηκεύτηκε. Στείλε του τον σύνδεσμο εγγραφής.", saved: "Αποθηκεύτηκε.", stage: "Το στάδιο άλλαξε.", log: "Η επαφή καταγράφηκε.", archived: "Το βήμα αρχειοθετήθηκε.", meta: "Συνδέθηκε: τα μηνύματα αυτού του λογαριασμού γράφονται πλέον εδώ.", link: "Συνδέθηκε.", deal_new: "Η ευκαιρία αποθηκεύτηκε.", deal_saved: "Η ευκαιρία αποθηκεύτηκε.", deal_won: "Κερδήθηκε· ο πελάτης ενημερώθηκε.", deal_lost: "Σημειώθηκε ως χαμένη.", tomorrow: "Μετατέθηκε για αύριο.", week: "Μετατέθηκε για μία εβδομάδα από σήμερα.", noanswer: "Καταγράφηκε: δεν σήκωσε. Ξανά την επόμενη εργάσιμη.", merged: "Ενώθηκαν. Το ιστορικό πέρασε εδώ." };
const ST_L: Record<string, string> = { active: "ενεργή", pending: "προς έγκριση", rejected: "απορρίφθηκε" };
/** Upsell pricing: yearly or once, discount, and (yearly) what it costs until the next renewal. */
function UpsellPricing({ id, d }: { id: string; d?: Deal }) {
  const until = d?.gift_to_renewal ? "gift" : d?.prorata != null ? "custom" : "auto";
  return (
    <>
      <fieldset className="ld-fs"><legend>Χρέωση</legend>
        <div className="chips ld-kinds">
          <label className="chip"><input type="radio" name="period" value="year" defaultChecked={d ? d.period === "year" : undefined} /> Ετήσια, μαζί με τη συνδρομή</label>
          <label className="chip"><input type="radio" name="period" value="once" defaultChecked={d ? d.period === "once" : undefined} /> Εφάπαξ, πληρώνεται αμέσως</label>
        </div>
        {!d ? <small className="meta">Αν δεν διαλέξεις, ισχύει ό,τι έχει το προϊόν.</small> : null}
      </fieldset>
      <label htmlFor={`dp-${id}`}>Έκπτωση % (μένει κάθε χρόνο)</label><input id={`dp-${id}`} name="discount_pct" inputMode="decimal" defaultValue={d?.discount_pct || ""} placeholder="0" />
      <fieldset className="ld-fs"><legend>Μέχρι την επόμενη ανανέωση (μόνο για ετήσια)</legend>
        <div className="chips ld-kinds">
          <label className="chip"><input type="radio" name="until" value="auto" defaultChecked={until === "auto"} /> Αναλογικά για τις μέρες που μένουν</label>
          <label className="chip"><input type="radio" name="until" value="custom" defaultChecked={until === "custom"} /> Δικό μου ποσό</label>
          <label className="chip"><input type="radio" name="until" value="gift" defaultChecked={until === "gift"} /> Δώρο μέχρι την ανανέωση</label>
        </div>
        <input name="prorata" aria-label="Ποσό μέχρι την ανανέωση" inputMode="decimal" defaultValue={d?.prorata ?? ""} placeholder="Ποσό ευρώ, για «Δικό μου ποσό»" />
      </fieldset>
    </>
  );
}
const when = (s: string) => new Date(s).toLocaleString("el-GR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Athens" });

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await requireRole("admin");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("leads").select(LEAD_COLS).eq("id", id).maybeSingle();
  // Suggested interest and possible duplicates of this lead (migration 144)
  const [{ data: hs }, { data: dp }] = await Promise.all([supabase.rpc("admin_heat_suggestions", { p_lead: id }), supabase.rpc("admin_lead_dups")]);
  const heatHint = ((hs ?? []) as HeatSuggestion[])[0];
  const dupN = ((dp ?? []) as { a: string; b: string }[]).filter((x) => x.a === id || x.b === id).length;
  if (!data) notFound();
  const l = data as Lead;
  const [{ data: events }, { data: biz }, { data: free }] = await Promise.all([
    supabase.from("lead_events").select("id, kind, body, from_stage, to_stage, at").eq("lead_id", id).order("at", { ascending: false }).limit(200),
    l.business_id ? supabase.from("businesses").select("id, name, slug, status, stats, review_count, created_at").eq("id", l.business_id).maybeSingle() : Promise.resolve({ data: null }),
    l.business_id ? Promise.resolve({ data: [] }) : supabase.from("businesses").select("id, name, area").order("name"),
  ]);
  const { data: taken } = l.business_id ? { data: [] } : await supabase.from("leads").select("business_id").not("business_id", "is", null);
  const takenIds = new Set((taken ?? []).map((t) => t.business_id));
  const freeBiz = (free ?? []).filter((b) => !takenIds.has(b.id));
  const needsAll = biz ? ((await supabase.rpc("admin_biz_needs")).data as { rows: BizNeedsRow[] } | null)?.rows ?? [] : [];
  const needs = needsAll.find((r) => r.business_id === biz?.id);
  const bookings = biz ? (await supabase.from("bookings").select("id", { count: "exact", head: true }).eq("business_id", biz.id).neq("status", "cancelled")).count ?? 0 : 0;
  const [{ data: dl }, { data: hl }, { data: si }, { data: pl }, { data: mi }, { data: soc }] = await Promise.all([
    supabase.from("deals").select(DEAL_COLS).eq("lead_id", id).order("created_at", { ascending: false }),
    l.business_id ? supabase.rpc("admin_business_health") : Promise.resolve({ data: [] }),
    supabase.from("subscription_items").select(SUB_COLS).eq("lead_id", id).order("created_at"),
    supabase.from("payments").select(PAY_COLS).eq("lead_id", id),
    supabase.from("meta_inbox").select("id, platform, name, username, preview, last_at").order("last_at", { ascending: false }).limit(100),
    supabase.from("lead_social_ids").select("platform, name, username").eq("lead_id", id),
  ]);
  const pays = (pl ?? []) as Payment[];
  const deals = (dl ?? []) as Deal[];
  const items = (si ?? []) as SubItem[];
  const sub = renewalLines(items);
  const planItem = items.find((i) => i.kind === "plan" && !i.ended_on);
  const health = ((hl ?? []) as Health[]).find((h) => h.business_id === l.business_id);
  // Renewals, upselling and payments belong to customers: a lead still in Sales (even signed up and using the app) shows none.
  const showDeals = l.stage === "paying" || deals.length > 0;
  const links = contactLinks(l);
  const cur = stageIx(l.stage);
  const now = today();
  const blocked = l.do_not_contact;
  const age = aging(l);
  // Days spent in each stage (Pipedrive-style bar), from the stage events; events come newest first.
  const stEv = (events ?? []).filter((e) => e.kind === "stage").slice().reverse();
  const spent: Record<string, number> = {};
  let stFrom = l.created_at, stCur = stEv[0]?.from_stage ?? l.stage;
  for (const e of stEv) { spent[stCur] = (spent[stCur] ?? 0) + Date.parse(e.at) - Date.parse(stFrom); stCur = e.to_stage ?? stCur; stFrom = e.at; }
  spent[stCur] = (spent[stCur] ?? 0) + Date.now() - Date.parse(stFrom);
  const daysIn = (k: string) => Math.max(0, Math.floor((spent[k] ?? 0) / 864e5));
  const HF: [string, string, (k: string) => boolean][] = [["", "Όλα", () => true], ["epafes", "Επαφές", (k) => k !== "stage" && k !== "system"], ["stadia", "Στάδια", (k) => k === "stage"], ["systima", "Σύστημα", (k) => k === "system"]];
  const hf = HF.find(([k]) => k === (sp.h ?? "")) ?? HF[0];
  const shown = (events ?? []).filter((e) => hf[2](e.kind));
  const nextTone = !l.next_at ? "" : l.next_at < now ? "late" : l.next_at === now ? "today" : "";
  const so = socialLinks(l), igs = socialHandles(l.instagram, "instagram");
  const social = (k: "messenger" | "instagram" | "tiktok", label: string, icon: IconName) => so[k].known ? <SocialMsg pill text={pitch(l, k === "messenger" ? "facebook" : k, l.attempt_at || l.contacted_at ? "biz-call" : "biz-dm")} items={[{ k, label, icon, ...so[k] }]} /> : null;
  const cbtn = (k: keyof ReturnType<typeof contactLinks>, label: string, ic: IconName) => links[k] ? <a key={k} className={`pd-cb b-${k}`} href={links[k]} target={k === "whatsapp" ? "_blank" : undefined} rel="noopener"><Icon n={ic} s={16} /> {label}</a> : null;
  const handle = (v: string | null, h: "facebook" | "instagram" | "tiktok") => { const x = socialHandle(v, h); return x ? `@${x}` : v; };
  const rows: [IconName, string, ReactNode, ReactNode?, boolean?][] = [
    [(BIZ_TYPES.find((t) => t.name === l.type)?.icon as IconName | undefined) ?? "store", "Τύπος", l.type],
    ["pin", "Περιοχή", l.area || l.address ? <a href={mapsLink(l)} target="_blank" rel="noopener">{[l.address, l.area].filter(Boolean).join(", ")}</a> : null],
    ["user", "Υπεύθυνος", l.contact_name],
    ["phone", "Τηλέφωνο", l.phone, <>{cbtn("call", "Κλήση", "phone")}{links.viber ? <SocialMsg pill pillLabel="Viber" text={pitch(l, "viber")} items={[{ k: "viber", label: "Viber", icon: "viber", url: links.viber, known: true }]} /> : null}{cbtn("whatsapp", "WhatsApp", "whatsapp")}{cbtn("sms", "SMS", "chat")}
      {isOpen(l.stage) && l.phone ? <form action={quickOutcome}><Pending /><input type="hidden" name="id" value={l.id} /><input type="hidden" name="o" value="noanswer" /><input type="hidden" name="back" value="lead" /><button className="pd-cb b-noans" title="Καταγράφει την κλήση και το βάζει ξανά την επόμενη εργάσιμη"><Icon n="phoneoff" s={16} /> Δεν σήκωσε</button></form> : null}</>, true],
    ["mail", "Email", l.email, cbtn("email", "Email", "mail")],
    ["globe", "Ιστοσελίδα", l.website ? <a href={/^https?:/.test(l.website) ? l.website : `https://${l.website}`} target="_blank" rel="noopener">{l.website.replace(/^https?:\/\/(www\.)?/, "")}</a> : null],
    ["facebook", "Facebook", handle(l.facebook, "facebook"), social("messenger", "Facebook", "facebook")],
    ["instagram", "Instagram", igs.length ? igs.map((h) => `@${h}`).join(" · ") : l.instagram, igs.length > 1
      ? <SocialMsg pill text={pitch(l, "instagram", l.attempt_at || l.contacted_at ? "biz-call" : "biz-dm")} items={igs.map((h) => ({ k: `instagram-${h}`, label: `@${h}`, icon: "instagram" as IconName, url: `https://ig.me/m/${h}`, known: true }))} />
      : social("instagram", "Instagram", "instagram")],
    ["tiktok", "TikTok", handle(l.tiktok, "tiktok"), social("tiktok", "TikTok", "tiktok")],
    [(l.source && SOURCE_ICON[l.source]) || "tag", "Πηγή", l.source],
    ["store", "Ανταγωνιστές", l.platforms?.length ? platformsText(l) : null],
    ["shield", "Άδεια", CONSENT[l.consent] + (l.consent_note ? ` (${l.consent_note})` : "")],
    ["euro", "Πακέτο", l.plan ? `${l.plan}${yearly(items) ? ` · ${eur(yearly(items))}/χρόνο` : ""}` : null],
    ["note", "Σημειώσεις", l.notes], ["clock", "Καταχώριση", fmtDate(l.created_at.slice(0, 10))],
  ];

  // A customer is worked only through its Renewal and Upselling deals: they come first and the Sales next step is hidden.
  const customer = l.stage === "paying";
  const dealsSec = showDeals ? (
        <section className="panel" id="deals">
          <div className="ld-h"><H i="redo" n={deals.filter((d) => isDealOpen(d.stage)).length}>Ανανεώσεις & upselling</H>
            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
              <Link className="btn ghost sm" href={`/diaxeirisi/leads/${l.id}?neadeal=upsell#deals`}><Icon n="spark" s={16} /> Upselling</Link>
              {l.stage === "paying" ? <Link className="btn ghost sm" href={`/diaxeirisi/leads/${l.id}?neadeal=renewal#deals`}><Icon n="redo" s={16} /> Ανανέωση</Link> : null}
            </div>
          </div>
          {l.stage === "paying" ? <p className="meta"><Icon n="flag" s={14} /> {l.renews_at ? <>Επόμενη ανανέωση στις <b>{fmtDate(l.renews_at)}</b>.</> : <>Δεν έχει ημερομηνία ανανέωσης. <Link href={`/diaxeirisi/leads/${l.id}?plironei=1#stage-pay`}>Όρισέ την</Link>.</>}</p> : null}
          {items.length ? (
            <div className="sub-box">
              <b><Icon n="receipt" s={16} /> Συνδρομή · επόμενη ανανέωση {eur(sub.total)}</b>
              <ul>{sub.lines.map((x, i) => <li key={i}><span>{x.l}{x.note ? <small> · {x.note}</small> : null}</span><b>{eur(x.n)}</b></li>)}</ul>
              {items.some((i) => i.kind === "once") ? <p className="meta">Εφάπαξ (πληρώθηκαν αμέσως): {items.filter((i) => i.kind === "once").map((i) => `${i.title} ${eur(Number(i.price) * (1 - Number(i.discount_pct) / 100))} (${fmtDate(i.settled_on ?? i.starts_on)})`).join(", ")}</p> : null}
              {l.stage === "paying" ? <Link href={`/diaxeirisi/leads/${l.id}?plironei=1#stage-pay`}>Αλλαγή πακέτου ή τιμής</Link> : null}
            </div>
          ) : null}
          {sp.neadeal === "upsell" || sp.neadeal === "renewal" ? (
            <form action={createDeal} className="ld-sub"><Pending /><input type="hidden" name="lead_id" value={l.id} /><input type="hidden" name="pipeline" value={sp.neadeal} />
              <b>{sp.neadeal === "renewal" ? "Νέα ανανέωση" : "Νέα ευκαιρία upselling"}</b>
              {sp.neadeal === "upsell" ? (
                <fieldset className="ld-fs"><legend>Τι θα του προτείνεις;</legend>
                  <div className="chips ld-kinds">{DEAL_PRODUCTS.map((x) => <label key={x.k} className="chip"><input type="radio" name="product" value={x.k} required /> {x.l}{x.amount ? ` · ${eur(x.amount)}${perL(x.period)}` : ""}</label>)}</div>
                </fieldset>
              ) : null}
              <div className="two"><div><label htmlFor="ndt">Τίτλος (προαιρετικά)</label><input id="ndt" name="title" maxLength={120} placeholder={sp.neadeal === "renewal" ? l.plan ?? "Συνδρομή" : "π.χ. Pro ετήσιο με έκπτωση"} /></div>
                <div><label htmlFor="nda">{sp.neadeal === "renewal" ? "Ποσό ευρώ (κενό = από τη συνδρομή)" : "Τιμή ευρώ (κενό = τιμή καταλόγου)"}</label><input id="nda" name="amount" inputMode="decimal" defaultValue={sp.neadeal === "renewal" ? sub.total || "" : ""} /></div></div>
              {sp.neadeal === "upsell" ? <UpsellPricing id="new" /> : null}
              <div className="two"><div><label htmlFor="ndd">{sp.neadeal === "renewal" ? "Λήγει στις" : "Αναμένεται κλείσιμο"}</label><DateInput id="ndd" name="due_at" defaultValue={sp.neadeal === "renewal" ? l.renews_at ?? "" : ""} /></div>
                <div><label htmlFor="ndx">Επόμενη ενέργεια</label><input id="ndx" name="next_action" defaultValue={sp.neadeal === "renewal" ? "Επικοινωνία για ανανέωση" : "Πρόταση"} maxLength={200} /></div></div>
              <label htmlFor="ndn">Πότε</label><DateInput id="ndn" name="next_at" defaultValue={addDays(now, 1)} min={now} required />
              <label htmlFor="ndo">Σημειώσεις</label><textarea id="ndo" name="notes" rows={2} maxLength={1000} />
              <div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn sm ok"><Icon n="check" s={16} /> Αποθήκευση</button><Link className="btn no sm" href={`/diaxeirisi/leads/${l.id}#deals`}>Άκυρο</Link></div>
            </form>
          ) : null}
          {deals.length ? (
            <ul className="dl-list">{deals.map((d) => {
              const stages = [...DEAL_STAGES[d.pipeline], { k: "lost", l: dealStageL(d.pipeline, "lost") }];
              return (
                <li key={d.id} className={isDealOpen(d.stage) ? "" : "closed"}>
                  <div className="ld-row"><b>{d.pipeline === "renewal" ? "Ανανέωση" : "Upselling"}: {dealName(d)}</b><span className={`ld-st d-${d.stage}`}>{dealStageL(d.pipeline, d.stage)}</span></div>
                  <span className="ld-facts">
                    {d.amount ? <Fact i="euro">{dealAmount(d)}</Fact> : null}
                    {d.due_at ? <Fact i="flag">{d.pipeline === "renewal" ? "λήξη" : "κλείσιμο"} {fmtDate(d.due_at)}</Fact> : null}
                    {isDealOpen(d.stage) && d.next_at ? <Fact i="cal">{d.next_action || "Επικοινωνία"} · {d.next_at === now ? "σήμερα" : fmtDate(d.next_at)}</Fact> : null}
                    {d.closed_at ? <Fact i="clock">έκλεισε {fmtDate(d.closed_at.slice(0, 10))}</Fact> : null}
                    {d.lost_reason ? <Fact i="x">{d.lost_reason}</Fact> : null}
                  </span>
                  {d.notes ? <p className="meta">{d.notes}</p> : null}
                  {sp.deal === d.id ? (
                    <form action={updateDeal} className="ld-sub"><Pending /><input type="hidden" name="id" value={d.id} />
                      <fieldset className="ld-fs"><legend>Στάδιο</legend>
                        <div className="chips ld-kinds">{stages.map((x) => <label key={x.k} className={`chip${x.k === "lost" ? " dl-lost" : ""}`}><input type="radio" name="stage" value={x.k} defaultChecked={x.k === d.stage} /> {x.l}</label>)}</div>
                      </fieldset>
                      <div className="two"><div><label htmlFor={`t-${d.id}`}>Τίτλος</label><input id={`t-${d.id}`} name="title" defaultValue={d.title ?? ""} maxLength={120} /></div>
                        <div><label htmlFor={`a-${d.id}`}>Ποσό €</label><input id={`a-${d.id}`} name="amount" inputMode="decimal" defaultValue={d.amount ?? ""} /></div></div>
                      {d.pipeline === "upsell" ? <UpsellPricing id={d.id} d={d} /> : null}
                      <div className="two"><div><label htmlFor={`d-${d.id}`}>{d.pipeline === "renewal" ? "Λήγει στις" : "Αναμένεται κλείσιμο"}</label><DateInput id={`d-${d.id}`} name="due_at" defaultValue={d.due_at ?? ""} /></div>
                        <div><label htmlFor={`x-${d.id}`}>Επόμενη ενέργεια</label><input id={`x-${d.id}`} name="next_action" defaultValue={d.next_action ?? "Επικοινωνία"} maxLength={200} /></div></div>
                      <label htmlFor={`n-${d.id}`}>Πότε (για ανοιχτή ευκαιρία)</label><DateInput id={`n-${d.id}`} name="next_at" defaultValue={d.next_at ?? addDays(now, 1)} />
                      <fieldset className="ld-fs"><legend>Αν χάθηκε, γιατί;</legend>
                        <div className="chips ld-kinds">{DEAL_LOST_REASONS.map(([k, t]) => <label key={k} className="chip"><input type="radio" name="lost_code" value={k} defaultChecked={d.lost_code === k} /> {t}</label>)}</div>
                        <input name="lost_reason" aria-label="Λεπτομέρειες" maxLength={300} placeholder="Λεπτομέρειες (προαιρετικά)" />
                      </fieldset>
                      <label htmlFor={`o-${d.id}`}>Σημειώσεις</label><textarea id={`o-${d.id}`} name="notes" rows={2} maxLength={1000} defaultValue={d.notes ?? ""} />
                      {d.pipeline === "renewal" ? <p className="meta">Το ποσό ακολουθεί τη συνδρομή (πακέτο + ετήσια πρόσθετα + ό,τι οφείλεται αναλογικά). «Ανανεώθηκε»: η ανανέωση πάει έναν χρόνο μετά και τα αναλογικά ποσά κλείνουν. «Δεν ανανέωσε»: η συνδρομή σταματά και το lead γίνεται «Χάθηκε» με επανεπικοινωνία σε 3 μήνες.</p> : <p className="meta">«Κερδήθηκε»: ένα ετήσιο πρόσθετο μπαίνει στη συνδρομή και ανανεώνεται κάθε χρόνο, και το ποσό μέχρι την ανανέωση προστίθεται στην επόμενη ανανέωση. Ένα εφάπαξ πληρώνεται αμέσως.</p>}
                      <div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn sm ok"><Icon n="check" s={16} /> Αποθήκευση</button><Link className="btn no sm" href={`/diaxeirisi/leads/${l.id}#deals`}>Άκυρο</Link></div>
                    </form>
                  ) : <Link className="btn ghost sm" href={`/diaxeirisi/leads/${l.id}?deal=${d.id}#deals`}><Icon n="edit" s={16} /> Αλλαγή</Link>}
                </li>
              );
            })}</ul>
          ) : !sp.neadeal ? <p className="meta">Καμία ευκαιρία ακόμα.{l.stage === "paying" ? " Η ανανέωση ανοίγει μόνη της 45 μέρες πριν τη λήξη." : ""}</p> : null}
        </section>
      ) : null;

  return (
    <div className="ld-d pd">
      <BackLink href="/diaxeirisi/leads" label="CRM" />
      <header className="pd-head">
        <div className="pd-title">
          <h1>{l.name}</h1>
        </div>
        <div className="pd-won">
          <HeatPick id={l.id} k={l.heat} />
          {l.stage !== "paying" ? <Link className="btn ok sm" href={`/diaxeirisi/leads/${l.id}?plironei=1#stage-pay`}><Icon n="euro" s={16} /> Πελάτης</Link> : <span className="pd-badge ok"><Icon n="check" s={15} /> Πελάτης</span>}
          {l.stage !== "lost" ? <Link className="btn no sm" href={`/diaxeirisi/leads/${l.id}?xathike=1#lost`}><Icon n="x" s={16} /> Χάθηκε</Link> : <span className="pd-badge no"><Icon n="x" s={15} /> Χάθηκε</span>}
        </div>
      </header>

      {heatHint ? <HeatHint s={heatHint} back={`/diaxeirisi/leads/${id}`} /> : null}
      {dupN ? <p className="ld-hint"><span className="ld-hint-t"><Icon n="users" s={16} /> Μοιάζει με {dupN === 1 ? "ένα άλλο lead" : `${dupN} άλλα leads`} (ίδιο τηλέφωνο, email, Instagram ή όνομα και περιοχή).</span><Link className="btn sm" href="/diaxeirisi/leads/dipla">Δες και ένωσε</Link></p> : null}
      <ol className={`pd-pipe${l.stage === "lost" ? " lost" : ""}`} aria-label="Στάδιο">
        {STAGES.map((s, i) => {
          const done = l.stage !== "lost" && i <= cur;
          const d = daysIn(s.k);
          const label = <><b><Icon n={done && i !== cur ? "check" : STAGE_ICON[s.k]} s={14} /> {s.l}</b><small>{i === cur ? `${d} ${d === 1 ? "μέρα" : "μέρες"}` : done ? `${d}μ` : ""}</small></>;
          return (
            <li key={s.k} className={`${done ? "done" : ""}${i === cur ? " cur" : ""}${i === cur && age.tone ? ` ${age.tone}` : ""}`} title={s.d}>
              {s.k === "paying" && l.stage !== "paying" ? <Link href={`/diaxeirisi/leads/${l.id}?plironei=1#stage-pay`}>{label}</Link> : (
                <form action={setStage}><Pending /><input type="hidden" name="id" value={l.id} /><input type="hidden" name="stage" value={s.k} /><button disabled={i === cur}>{label}</button></form>
              )}
            </li>
          );
        })}
      </ol>
      <Notice error={sp.error} info={sp.ok ? OKS[sp.ok] : undefined} />
      {blocked ? <p className="err"><Icon n="phoneoff" s={16} /> Ζήτησε να μην επικοινωνήσουμε ξανά. Οι ενέργειες επικοινωνίας είναι κρυφές.</p> : null}
      {sp.plironei || sp.xathike || l.stage === "lost" ? <section className="panel pd-stagef">
        {sp.plironei ? (
          <form action={setStage} className="ld-sub" id="stage-pay"><Pending /><input type="hidden" name="id" value={l.id} /><input type="hidden" name="stage" value="paying" />
            <div className="two"><div><label htmlFor="pplan">Πακέτο</label><input id="pplan" name="plan" defaultValue={planItem?.title ?? l.plan ?? "Pro"} maxLength={80} /></div>
              <div><label htmlFor="pprice">Τιμή τον χρόνο (ευρώ)</label><input id="pprice" name="price" inputMode="decimal" defaultValue={planItem?.price ?? PLAN_PRICE} /></div></div>
            <div className="two"><div><label htmlFor="pdisc">Έκπτωση % (κάθε χρόνο)</label><input id="pdisc" name="discount_pct" inputMode="decimal" defaultValue={planItem?.discount_pct || ""} placeholder="0" /></div>
              <div><label htmlFor="pstart">Ξεκίνησε στις</label><DateInput id="pstart" name="starts_on" defaultValue={planItem?.starts_on ?? now} /></div></div>
            <label htmlFor="pren">Ανανέωση στις (κενό = ένας χρόνος μετά)</label><DateInput id="pren" name="renews_at" defaultValue={l.renews_at ?? ""} />
            <p className="meta">Η συνδρομή είναι πάντα ετήσια. 45 μέρες πριν την ανανέωση, ο πελάτης μπαίνει μόνος του στο pipeline «Renewals» με το ποσό της επόμενης χρονιάς.</p>
            <button className="btn sm ok"><Icon n="euro" s={16} /> Έγινε πελάτης</button>
          </form>
        ) : null}
        {l.stage === "lost" ? <p className="err"><Icon n="x" s={15} /> Χάθηκε{l.lost_at ? ` στις ${fmtDate(l.lost_at.slice(0, 10))}` : ""}: {l.lost_reason}{l.next_at ? ` · επανεπικοινωνία ${fmtDate(l.next_at)}` : ""}</p> : sp.xathike ? (
          <form action={setStage} className="ld-sub" id="lost"><Pending /><input type="hidden" name="id" value={l.id} /><input type="hidden" name="stage" value="lost" />
            <fieldset className="ld-fs"><legend>Γιατί χάθηκε;</legend>
              <div className="chips ld-kinds">{LOST_REASONS.map(([k, t]) => <label key={k} className="chip"><input type="radio" name="lost_code" value={k} required /> {t}</label>)}</div>
            </fieldset>
            <label htmlFor="lost_reason">Λεπτομέρειες (προαιρετικά)</label><input id="lost_reason" name="lost_reason" maxLength={300} placeholder="π.χ. του φαίνεται ακριβό το Pro" />
            <label htmlFor="recontact">Να το ξαναδοκιμάσουμε;</label>
            <select id="recontact" name="recontact" defaultValue="90">{RECONTACT.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
            <p className="meta">Τα χαμένα leads συχνά επιστρέφουν: η επανεπικοινωνία εμφανίζεται στις «Ενέργειες» την ημέρα της.</p>
            <button className="btn sm danger"><Icon n="x" s={16} /> Σήμανση ως χαμένο</button>
          </form>
        ) : null}
        {l.stage === "lost" ? <p className="meta">Πάτα ένα στάδιο στη μπάρα για να το ανοίξεις ξανά.</p> : null}
      </section> : null}

      <div className="pd-grid">
        <main className="pd-main">
          {sp.edit ? (
            <section className="panel">
              <H i="edit">Αλλαγή στοιχείων</H>
              <form action={updateLead}><Pending /><input type="hidden" name="id" value={l.id} />
                <LeadFields l={l} />
                <div className="row" style={{ gap: 8, marginTop: 14 }}><button className="btn">Αποθήκευση</button><Link className="btn no" href={`/diaxeirisi/leads/${l.id}`}>Άκυρο</Link></div>
              </form>
            </section>
          ) : null}

          {customer ? dealsSec : null}

          <section className="panel pd-comp" id="log">
            <div className="lm-row"><LeadMessages lead={l.id} rows={(mi ?? []) as InboxRow[]} linked={(soc ?? []).map((x) => `${x.platform === "instagram" ? "Instagram" : "Messenger"} ${x.username ? "@" + x.username : x.name ?? ""}`)} /></div>
            <form action={logContact} className="pd-log"><Pending /><input type="hidden" name="id" value={l.id} />
              <div className="pd-tabs" role="radiogroup" aria-label="Τρόπος">
                {KINDS.map(([k, label], i) => <label key={k}><input type="radio" name="kind" value={k} defaultChecked={i === 0} /><span><Icon n={KIND_ICON[k]} s={15} /> {label}</span></label>)}
              </div>
              <textarea id="body" name="body" rows={3} aria-label="Τι ειπώθηκε" placeholder="Τι ειπώθηκε; π.χ. Ενδιαφέρεται, να ξαναπάρω μετά τις γιορτές" />
              {customer ? <div className="pd-next pd-next-c"><button className="btn"><Icon n="check" s={18} /> Καταγραφή</button></div> : <div className="pd-next">
                <div><label htmlFor="lnext">Επόμενη ενέργεια</label><input id="lnext" name="next_action" defaultValue={l.next_action ?? ""} placeholder="π.χ. Παρουσίαση στο συνεργείο" /></div>
                <div><label htmlFor="lnext_at">Πότε</label><DateInput id="lnext_at" name="next_at" defaultValue={l.next_at && l.next_at > now ? l.next_at : ""} min={now} required={isOpen(l.stage)} /></div>
                <button className="btn"><Icon n="check" s={18} /> Καταγραφή</button>
              </div>}
            </form>
          </section>

          <section className={`panel pd-focus ${nextTone}`}>
            <H i="flag">Επόμενο βήμα</H>
            {customer ? (deals.some((d) => isDealOpen(d.stage) && d.next_at) ? null : <p className="meta">Κανένα βήμα στα Renewal / Upselling.</p>) : l.next_at || l.next_action ? (
              <div className="pd-nx"><Icon n="cal" s={18} /> <b>{l.next_action || "Επικοινωνία"}</b> <span>{l.next_at ? (l.next_at === now ? "σήμερα" : l.next_at < now ? `εκκρεμεί από ${fmtDate(l.next_at)}` : fmtDate(l.next_at)) : ""}</span>
                <form action={archiveNext} className="pd-arch"><Pending /><input type="hidden" name="id" value={l.id} />
                  <button className="btn ghost" title="Το βήμα φεύγει από τις «Ενέργειες» και μένει σημείωση στο ιστορικό"><Icon n="check" s={16} /> Αρχειοθέτηση</button>
                </form></div>
            ) : l.next_skip && isOpen(l.stage) ? <p className="meta"><Icon n="check" s={16} /> Δεν χρειάζεται επόμενο βήμα: {l.next_skip}</p>
            : isOpen(l.stage) && !isPool(l) ? <>
              <p className="ld-nonext-bar"><Icon n="alert" s={18} /> <b>Χωρίς επόμενο βήμα.</b> Γράψε το στην καταγραφή από πάνω.</p>
              <form action={skipNext} className="ld-setnext ld-skip"><Pending /><input type="hidden" name="id" value={l.id} /><input type="hidden" name="back" value={`/diaxeirisi/leads/${l.id}`} />
                <input name="reason" aria-label="Γιατί δεν χρειάζεται" defaultValue="Μιλάμε συχνά στα μηνύματα" maxLength={120} />
                <button className="btn sm ghost"><Icon n="x" s={16} /> Δεν χρειάζεται</button>
              </form></> : <p className="meta">Κανένα προγραμματισμένο βήμα.</p>}
            {deals.filter((d) => isDealOpen(d.stage) && d.next_at).map((d) => <p key={d.id} className="pd-nx sub"><Icon n="redo" s={16} /> {d.next_action || "Επικοινωνία"} · {dealName(d)} <span>{d.next_at === now ? "σήμερα" : fmtDate(d.next_at!)}</span></p>)}
          </section>

          <section className="panel">
            <div className="ld-h"><H i="history" n={events?.length ?? 0}>Ιστορικό</H></div>
            <nav className="pd-hf" aria-label="Φίλτρο ιστορικού">
              {HF.map(([k, t, f]) => <Link key={k} href={`/diaxeirisi/leads/${l.id}${k ? `?h=${k}` : ""}`} scroll={false} className={hf[0] === k ? "on" : undefined}>{t} <small>{(events ?? []).filter((e) => f(e.kind)).length}</small></Link>)}
            </nav>
            {shown.length ? (
              <ol className="ld-tl">
                {shown.map((e) => (
                  <li key={e.id} className={`k-${e.kind}`}>
                    <span className="ld-tli"><Icon n={KIND_ICON[e.kind] ?? "info"} s={13} /></span>
                    <div><b>{e.kind === "stage" ? `${STAGE_L[e.from_stage ?? ""] ?? "—"} → ${STAGE_L[e.to_stage ?? ""] ?? "—"}` : KIND_L[e.kind] ?? e.kind}</b> <small className="meta">{when(e.at)}</small></div>
                    {e.body ? <p>{e.body}</p> : null}
                  </li>
                ))}
              </ol>
            ) : <p className="meta"><Icon n="history" s={15} /> Τίποτα εδώ ακόμα.</p>}
          </section>

      {!customer ? dealsSec : null}

      {showDeals || pays.length ? <Payments leadId={l.id} pays={pays} sp={sp} now={now} suggest={sub.total} /> : null}
        </main>

        <aside className="pd-side">
          <section className="panel">
            <div className="ld-h"><H i="info">Στοιχεία</H>{sp.edit ? null : <Link className="btn ghost sm" href={`/diaxeirisi/leads/${l.id}?edit=1`}><Icon n="edit" s={16} /> Αλλαγή</Link>}</div>
          <ul className="pd-rows">
            {rows.filter(([, , v]) => v).map(([ic, k, v, extra, below]) => <li key={k}><span className="pd-ic"><Icon n={ic} s={16} /></span><div className="pd-v"><small>{k}</small><span>{v}</span></div>{extra && !blocked ? <span className={below ? "pd-cgrid" : "pd-ca"}>{extra}</span> : null}</li>)}
          </ul>
          {!blocked && !l.phone && !l.email ? <p className="meta">Πρόσθεσε τηλέφωνο ή email για να επικοινωνήσεις.</p> : null}
          </section>

      <section className="panel">
        <H i="store">Επιχείρηση στο Tutumu</H>
        {biz ? (
          <>
            <p><b>{biz.status === "active" ? <Link href={`/epixeiriseis/${biz.slug}`}>{biz.name}</Link> : biz.name}</b> <span className="meta">· {ST_L[biz.status] ?? biz.status} · εγγραφή {fmtDate(biz.created_at.slice(0, 10))}</span></p>
            <div className="crm-nums"><span><Icon n="eye" s={15} /> <b>{Number((biz.stats as Record<string, number> | null)?.views ?? 0)}</b> προβολές</span><span><Icon n="cal" s={15} /> <b>{bookings}</b> ραντεβού</span><span><Icon n="star" s={15} /> <b>{biz.review_count}</b> κριτικές</span></div>
            {health ? (
              <div className={`hl-box ${health.level}`}>
                <span className={`hl-ring ${health.level}`} style={{ ["--p" as string]: health.score }} aria-label={`Υγεία ${health.score} από 100`}><b>{health.score}</b></span>
                <div><b>Υγεία πελάτη: {HEALTH[health.level].l}</b>
                  {health.reasons.length ? <ul className="hl-why">{health.reasons.map((r) => <li key={r}><Icon n="alert" s={13} /> {r}</li>)}</ul> : <p className="meta">Όλα καλά.</p>}
                  <p className="hl-act"><Icon n="arrow" s={15} /> <b>{healthAction(health)}</b></p>
                </div>
              </div>
            ) : null}
            {needs ? (
              <details className="nd-need-w"><summary><Icon n="chat" s={15} /> <b>Οι ανάγκες της</b> <span className="meta">· απάντησε {fmtDate(needs.answered_at.slice(0, 10))}</span></summary>
                <div className="nd-need">{NEEDS_Q.filter((q) => needs.answers[q.k]).map((q) => <div key={q.k}><small>{q.q}</small><p>«{needs.answers[q.k]}»</p></div>)}</div>
              </details>
            ) : null}
            {biz.status === "pending" ? <p className="meta"><Link href="/diaxeirisi/epixeiriseis?k=pending">Έγκριση της σελίδας</Link>: το lead γίνεται «Ενεργή» αυτόματα.</p> : null}
          </>
        ) : (
          <form action={linkBusiness}><Pending /><input type="hidden" name="id" value={l.id} />
            <p className="meta">Δεν έχει συνδεθεί ακόμα. Αν γράφτηκε χωρίς τον σύνδεσμο, διάλεξέ την:</p>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <select name="business_id" required aria-label="Επιχείρηση" style={{ flex: 1, minWidth: 200 }}><option value="">Διάλεξε επιχείρηση</option>{freeBiz.map((b) => <option key={b.id} value={b.id}>{b.name}{b.area ? ` · ${b.area}` : ""}</option>)}</select>
              <button className="btn sm"><Icon n="link" s={16} /> Σύνδεση</button>
            </div>
          </form>
        )}
      </section>

          {!blocked ? (
            <section className="panel">
              <H i="link">Σύνδεσμοι</H>
              {!l.business_id && (<>
                <h3 className="ld-h3"><Icon n="store" s={17} /> Έτοιμη σελίδα</h3>
                <CopyLink url={pageLink(l.token, "instagram")} />
                <p className="meta">Η σελίδα τους όπως θα είναι στο Tutumu{l.profile?.services?.length ? `, με ${l.profile.services.length} υπηρεσίες` : ""}. <a href={pageLink(l.token)} target="_blank" rel="noopener">Άνοιγμα</a>. Όταν την ανοίξουν, γράφεται στο ιστορικό.</p>
              </>)}
              <h3 className="ld-h3"><Icon n="link" s={17} /> Σύνδεσμος εγγραφής</h3>
              <CopyLink url={leadLink(l.token)} />
              <p className="meta">Όποιος γραφτεί από εδώ συνδέεται με αυτό το lead («Εγγραφή»).{l.consent === "cold" ? " Χωρίς άδεια για μηνύματα: μόνο προσωπικά." : ""}</p>
              <p className="meta"><Icon n="mail" s={14} /> Τα email με Bcc ή προώθηση στο <b>{CRM_INBOX}</b> γράφονται μόνα τους στο ιστορικό.</p>
              <details className="ld-pitch"><summary><Icon n="chat" s={16} /> Έτοιμο μήνυμα</summary><textarea readOnly rows={5} defaultValue={pitch(l, "instagram")} aria-label="Έτοιμο μήνυμα" /></details>
            </section>
          ) : null}

          {!blocked ? (
            <details className="panel pd-pb" id="senaria">
              <summary><H i="book">Σενάρια</H></summary>
              <Playbooks lead={l} />
            </details>
          ) : null}

          <details className="ld-del">
            <summary><Icon n="trash" s={15} /> Διαγραφή lead</summary>
            <form action={deleteLead}><Pending /><input type="hidden" name="id" value={l.id} /><p className="meta">Σβήνεται το {l.name} μαζί με όλο το ιστορικό του.</p><ConfirmSubmit className="btn sm danger" label={<><Icon n="trash" s={16} /> Διαγραφή lead</>} title="Διαγραφή lead;" confirm="Διαγραφή lead">Σβήνεται για πάντα το <b>{l.name}</b> με όλο το ιστορικό του (επαφές, στάδια, email, μηνύματα). Δεν γίνεται να το πάρεις πίσω.</ConfirmSubmit></form>
          </details>
        </aside>
      </div>
    </div>
  );
}
