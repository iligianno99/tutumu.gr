import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon, { type IconName } from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import CopyLink from "@/components/CopyLink";
import DateInput from "@/components/DateInput";
import { CONSENT, KINDS, KIND_ICON, KIND_L, LEAD_COLS, SOURCE_ICON, STAGE_ICON, platformsText, LOST_REASONS, RECONTACT, STAGES, STAGE_L, aging, contactLinks, socialLinks, isOpen, isPool, leadLink, pageLink, mapsLink, pitch, stageIx, type Lead } from "@/lib/leads";
import { fmtDate, today } from "@/lib/cars";
import { deleteLead, linkBusiness, logContact, quickOutcome, setStage, updateLead } from "../actions";
import LeadFields from "../LeadFields";
import { Fact, H, StageBadge } from "../Bits";
import HeatPick from "../HeatPick";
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

export const metadata: Metadata = { title: "Lead" };

type SP = { ok?: string; error?: string; edit?: string; xathike?: string; neapliromi?: string; plirothike?: string; doseis?: string; allagi?: string; plironei?: string; deal?: string; neadeal?: string };
const OKS: Record<string, string> = { pay_new: "Η πληρωμή αποθηκεύτηκε.", pay_paid: "Σημειώθηκε ως πληρωμένη.", pay_undo: "Η πληρωμή άνοιξε ξανά.", pay_split: "Χωρίστηκε σε δόσεις.", pay_saved: "Αποθηκεύτηκε.", pay_deleted: "Η πληρωμή διαγράφηκε.", new: "Το lead αποθηκεύτηκε. Στείλε του τον σύνδεσμο εγγραφής.", saved: "Αποθηκεύτηκε.", stage: "Το στάδιο άλλαξε.", log: "Η επαφή καταγράφηκε.", link: "Συνδέθηκε.", deal_new: "Η ευκαιρία αποθηκεύτηκε.", deal_saved: "Η ευκαιρία αποθηκεύτηκε.", deal_won: "Κερδήθηκε· ο πελάτης ενημερώθηκε.", deal_lost: "Σημειώθηκε ως χαμένη.", tomorrow: "Μετατέθηκε για αύριο.", week: "Μετατέθηκε για σε μία εβδομάδα.", noanswer: "Καταγράφηκε: δεν σήκωσε. Ξανά την επόμενη εργάσιμη." };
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
  const bookings = biz ? (await supabase.from("bookings").select("id", { count: "exact", head: true }).eq("business_id", biz.id).neq("status", "cancelled")).count ?? 0 : 0;
  const [{ data: dl }, { data: hl }, { data: si }, { data: pl }] = await Promise.all([
    supabase.from("deals").select(DEAL_COLS).eq("lead_id", id).order("created_at", { ascending: false }),
    l.business_id ? supabase.rpc("admin_business_health") : Promise.resolve({ data: [] }),
    supabase.from("subscription_items").select(SUB_COLS).eq("lead_id", id).order("created_at"),
    supabase.from("payments").select(PAY_COLS).eq("lead_id", id),
  ]);
  const pays = (pl ?? []) as Payment[];
  const deals = (dl ?? []) as Deal[];
  const items = (si ?? []) as SubItem[];
  const sub = renewalLines(items);
  const planItem = items.find((i) => i.kind === "plan" && !i.ended_on);
  const health = ((hl ?? []) as Health[]).find((h) => h.business_id === l.business_id);
  const showDeals = !!l.business_id || l.stage === "paying" || deals.length > 0;
  const links = contactLinks(l);
  const cur = stageIx(l.stage);
  const now = today();
  const blocked = l.do_not_contact;
  const age = aging(l);
  const contacts: [keyof typeof links, string, IconName][] = [["call", "Κλήση", "phone"], ["viber", "Viber", "chat"], ["whatsapp", "WhatsApp", "chat"], ["sms", "SMS", "chat"], ["email", "Email", "mail"]];

  return (
    <div className="ld-d">
      <Link href="/diaxeirisi/leads" className="back"><Icon n="back" s={18} /> CRM</Link>
      <div className="ld-top"><h1>{l.name}</h1><StageBadge k={l.stage} /></div>
      <HeatPick id={l.id} k={l.heat} />
      <p className="ld-facts ld-facts-top">
        {l.type ? <Fact i="store">{l.type}</Fact> : null}
        {l.area ? <Fact i="pin">{l.address || l.area ? <a href={mapsLink(l)} target="_blank" rel="noopener">{l.area}</a> : l.area}</Fact> : null}
        {l.contact_name ? <Fact i="user">{l.contact_name}</Fact> : null}
        {l.source ? <Fact i={SOURCE_ICON[l.source] ?? "tag"}>{l.source}</Fact> : null}
        {l.platforms?.length ? <span className="ld-comp"><Icon n="store" s={13} /> Σε: {platformsText(l)}</span> : null}
      </p>
      <Notice error={sp.error} info={sp.ok ? OKS[sp.ok] : undefined} />
      {isOpen(l.stage) && !l.next_at && !isPool(l) ? <p className="ld-nonext-bar"><Icon n="alert" s={18} /> <b>Χωρίς επόμενο βήμα.</b> <a href="#log">Όρισε τι κάνεις μετά και πότε</a>.</p> : null}
      {blocked ? <p className="err"><Icon n="phoneoff" s={16} /> Ζήτησε να μην επικοινωνήσουμε ξανά. Οι ενέργειες επικοινωνίας είναι κρυφές.</p> : null}

      <section className="panel">
        <div className="ld-h"><H i="flag">Στάδιο</H>{isOpen(l.stage) ? <span className={`ld-age ${age.tone}`}><Icon n="clock" s={14} /> {age.days ? `${age.days} ${age.days === 1 ? "μέρα" : "μέρες"} σε αυτό το στάδιο` : "Από σήμερα σε αυτό το στάδιο"}</span> : null}</div>
        <ol className="ld-steps">
          {STAGES.map((s, i) => {
            const done = l.stage !== "lost" && i <= cur;
            const auto = s.k === "signed" || s.k === "active";
            return (
              <li key={s.k} className={`${done ? "done" : ""}${i === cur ? " cur" : ""}`}>
                {s.k === "paying" && l.stage !== "paying" ? (
                  <Link href={`/diaxeirisi/leads/${l.id}?plironei=1#stage-pay`} className="ld-step"><span className="ld-n"><Icon n={STAGE_ICON[s.k]} s={15} /></span><span><b>{s.l}</b><small>{s.d}</small></span></Link>
                ) : (
                  <form action={setStage}><Pending /><input type="hidden" name="id" value={l.id} /><input type="hidden" name="stage" value={s.k} />
                    <button className="ld-step" disabled={i === cur} title={auto ? "Γίνεται και αυτόματα" : undefined}><span className="ld-n">{done ? <Icon n="check" s={15} /> : <Icon n={STAGE_ICON[s.k]} s={15} />}</span><span><b>{s.l}</b><small>{s.d}</small></span></button>
                  </form>
                )}
              </li>
            );
          })}
        </ol>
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
            <p className="meta">Τα χαμένα leads συχνά επιστρέφουν: η επανεπικοινωνία εμφανίζεται στο «Σήμερα» την ημέρα της.</p>
            <button className="btn sm danger"><Icon n="x" s={16} /> Σήμανση ως χαμένο</button>
          </form>
        ) : <Link className="ld-lost" href={`/diaxeirisi/leads/${l.id}?xathike=1#lost`}><Icon n="x" s={15} /> Σήμανση ως χαμένο</Link>}
        {l.stage === "lost" ? <p className="meta">Πάτα ένα στάδιο για να το ανοίξεις ξανά.</p> : null}
      </section>

      {showDeals ? (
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
              <div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn sm ok"><Icon n="check" s={16} /> Αποθήκευση</button><Link className="btn ghost sm" href={`/diaxeirisi/leads/${l.id}#deals`}>Άκυρο</Link></div>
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
                      <div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn sm ok"><Icon n="check" s={16} /> Αποθήκευση</button><Link className="btn ghost sm" href={`/diaxeirisi/leads/${l.id}#deals`}>Άκυρο</Link></div>
                    </form>
                  ) : <Link className="btn ghost sm" href={`/diaxeirisi/leads/${l.id}?deal=${d.id}#deals`}><Icon n="edit" s={16} /> Αλλαγή</Link>}
                </li>
              );
            })}</ul>
          ) : !sp.neadeal ? <p className="meta">Καμία ευκαιρία ακόμα.{l.stage === "paying" ? " Η ανανέωση ανοίγει μόνη της 45 μέρες πριν τη λήξη." : ""}</p> : null}
        </section>
      ) : null}

      {showDeals || pays.length ? <Payments leadId={l.id} pays={pays} sp={sp} now={now} suggest={sub.total} /> : null}

      {!blocked ? (
        <section className="panel">
          <H i="phone">Επικοινωνία</H>
          <div className="ld-acts">
            {contacts.map(([k, label, ic]) => links[k] ? <a key={k} className="btn ghost sm" href={links[k]} target={k === "whatsapp" ? "_blank" : undefined} rel="noopener"><Icon n={ic} s={18} /> {label}</a> : null)}
            {!l.phone && !l.email ? <p className="meta">Πρόσθεσε τηλέφωνο ή email για να επικοινωνήσεις.</p> : null}
            <SocialMsg text={pitch(l)} items={(() => { const so = socialLinks(l); return [
              { k: "messenger", label: "Facebook", icon: "facebook" as IconName, ...so.messenger },
              { k: "instagram", label: "Instagram", icon: "instagram" as IconName, ...so.instagram },
              { k: "tiktok", label: "TikTok", icon: "tiktok" as IconName, ...so.tiktok }]; })()} />
            {isOpen(l.stage) && l.phone ? <form action={quickOutcome}><Pending /><input type="hidden" name="id" value={l.id} /><input type="hidden" name="o" value="noanswer" /><input type="hidden" name="back" value="lead" /><button className="btn ghost sm ld-noans"><Icon n="phoneoff" s={18} /> Δεν σήκωσε</button></form> : null}
          </div>
          <p className="meta">WhatsApp, SMS και email ανοίγουν με έτοιμο μήνυμα και τον σύνδεσμο της έτοιμης σελίδας τους. Στα Facebook, Instagram και TikTok το μήνυμα αντιγράφεται και κάνεις επικόλληση. Βάλε το προφίλ τους στην επεξεργασία για να ανοίγει κατευθείαν η συνομιλία. Μετά κατέγραψε την επαφή παρακάτω.{l.consent === "cold" ? " Χωρίς άδεια για μηνύματα: μόνο προσωπικά, όχι μαζικά." : ""}</p>
          {!l.business_id && (<>
            <h3 className="ld-h3"><Icon n="store" s={17} /> Έτοιμη σελίδα</h3>
            <CopyLink url={pageLink(l.token)} />
            <p className="meta">Η σελίδα τους όπως θα είναι στο Tutumu{l.profile?.services?.length ? `, με ${l.profile.services.length} υπηρεσίες` : ""}{l.profile?.brands?.length ? ` και μάρκες ${l.profile.brands.join(", ")}` : ""}. <a href={pageLink(l.token)} target="_blank" rel="noopener">Άνοιγμα</a>. Το έτοιμο μήνυμα στέλνει αυτόν τον σύνδεσμο. Όταν την ανοίξουν, γράφεται στο ιστορικό και το Κρύο γίνεται Κανονικό. Με την εγγραφή η σελίδα γεμίζει μόνη της με περιγραφή, υπηρεσίες, μάρκες και τηλέφωνα.</p>
          </>)}
          <h3 className="ld-h3"><Icon n="link" s={17} /> Σύνδεσμος εγγραφής</h3>
          <CopyLink url={leadLink(l.token)} />
          <p className="meta">Όποιος γραφτεί από αυτόν (ή από την έτοιμη σελίδα) συνδέεται αυτόματα με αυτό το lead και το στάδιο γίνεται «Εγγραφή». Με την πρώτη εργασία ή το πρώτο ραντεβού που περνάει γίνεται «Ενεργή χρήση».</p>
          <details className="ld-pitch"><summary><Icon n="chat" s={16} /> Έτοιμο μήνυμα</summary><textarea readOnly rows={5} defaultValue={pitch(l)} aria-label="Έτοιμο μήνυμα" /></details>
        </section>
      ) : null}

      {!blocked ? (
        <section className="panel" id="senaria">
          <H i="book">Σενάρια</H>
          <Playbooks lead={l} />
        </section>
      ) : null}

      <section className="panel" id="log">
        <H i="note">Καταγραφή επαφής</H>
        <form action={logContact}><Pending /><input type="hidden" name="id" value={l.id} />
          <div className="chips ld-kinds" role="radiogroup" aria-label="Τρόπος">
            {KINDS.map(([k, label], i) => <label key={k} className="chip"><input type="radio" name="kind" value={k} defaultChecked={i === 0} /><Icon n={KIND_ICON[k]} s={15} /> {label}</label>)}
          </div>
          <label htmlFor="body">Τι ειπώθηκε</label>
          <textarea id="body" name="body" rows={3} placeholder="π.χ. Ενδιαφέρεται, να ξαναπάρω μετά τις γιορτές" />
          <div className="two">
            <div><label htmlFor="lnext">Επόμενη ενέργεια</label><input id="lnext" name="next_action" defaultValue={l.next_action ?? ""} placeholder="π.χ. Παρουσίαση στο συνεργείο" /></div>
            <div><label htmlFor="lnext_at">Πότε</label><DateInput id="lnext_at" name="next_at" defaultValue={l.next_at && l.next_at > now ? l.next_at : ""} min={now} required={isOpen(l.stage)} /></div>
          </div>
          <button className="btn" style={{ marginTop: 12 }}><Icon n="check" s={18} /> Καταγραφή</button>
        </form>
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

      <section className="panel">
        <div className="ld-h"><H i="info">Στοιχεία</H>{sp.edit ? null : <Link className="btn ghost sm" href={`/diaxeirisi/leads/${l.id}?edit=1`}><Icon n="edit" s={16} /> Αλλαγή</Link>}</div>
        {sp.edit ? (
          <form action={updateLead}><Pending /><input type="hidden" name="id" value={l.id} />
            <LeadFields l={l} />
            <div className="row" style={{ gap: 8, marginTop: 14 }}><button className="btn">Αποθήκευση</button><Link className="btn ghost" href={`/diaxeirisi/leads/${l.id}`}>Άκυρο</Link></div>
          </form>
        ) : (
          <dl className="ld-dl">
            {([["phone", "Τηλέφωνο", l.phone], ["mail", "Email", l.email], ["pin", "Διεύθυνση", l.address], ["globe", "Ιστοσελίδα", l.website], ["facebook", "Facebook", l.facebook], ["instagram", "Instagram", l.instagram], ["tiktok", "TikTok", l.tiktok], ["store", "Ανταγωνιστές", l.platforms?.length ? platformsText(l) : null], ["shield", "Άδεια", CONSENT[l.consent] + (l.consent_note ? ` (${l.consent_note})` : "")], ["cal", "Επόμενη ενέργεια", l.next_action ? `${l.next_action}${l.next_at ? ` · ${fmtDate(l.next_at)}` : ""}` : l.next_at ? fmtDate(l.next_at) : null], ["euro", "Πακέτο", l.plan ? `${l.plan}${yearly(items) ? ` · ${eur(yearly(items))}/χρόνο` : ""}` : null], ["note", "Σημειώσεις", l.notes], ["clock", "Καταχώριση", fmtDate(l.created_at.slice(0, 10))]] as [IconName, string, string | null][])
              .filter(([, , v]) => v).map(([ic, k, v]) => <div key={k}><dt><Icon n={ic} s={15} /> {k}</dt><dd>{v}</dd></div>)}
          </dl>
        )}
      </section>

      <section className="panel">
        <H i="history">Ιστορικό</H>
        {events?.length ? (
          <ol className="ld-tl">
            {events.map((e) => (
              <li key={e.id} className={`k-${e.kind}`}>
                <span className="ld-tli"><Icon n={KIND_ICON[e.kind] ?? "info"} s={13} /></span>
                <div><b>{e.kind === "stage" ? `${STAGE_L[e.from_stage ?? ""] ?? "—"} → ${STAGE_L[e.to_stage ?? ""] ?? "—"}` : KIND_L[e.kind] ?? e.kind}</b> <small className="meta">{when(e.at)}</small></div>
                {e.body ? <p>{e.body}</p> : null}
              </li>
            ))}
          </ol>
        ) : <p className="meta"><Icon n="history" s={15} /> Καμία επαφή ακόμα.</p>}
      </section>

      <details className="ld-del">
        <summary><Icon n="trash" s={15} /> Διαγραφή lead</summary>
        <form action={deleteLead}><Pending /><input type="hidden" name="id" value={l.id} /><p className="meta">Διαγράφεται μαζί με όλο το ιστορικό. Δεν αναιρείται.</p><button className="btn sm danger"><Icon n="trash" s={16} /> Οριστική διαγραφή</button></form>
      </details>
    </div>
  );
}
