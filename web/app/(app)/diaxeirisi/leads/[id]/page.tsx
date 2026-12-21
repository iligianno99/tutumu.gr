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
import "../../../garage.css";
import "../../../epixeirisi/biz.css";
import "../../admin.css";

export const metadata: Metadata = { title: "Lead" };

type SP = { ok?: string; error?: string; edit?: string; xathike?: string; plironei?: string };
const OKS: Record<string, string> = { new: "Το lead αποθηκεύτηκε. Στείλε του τον σύνδεσμο εγγραφής.", saved: "Αποθηκεύτηκε.", stage: "Το στάδιο άλλαξε.", log: "Η επαφή καταγράφηκε.", link: "Συνδέθηκε.", noanswer: "Καταγράφηκε: δεν σήκωσε. Ξανά την επόμενη εργάσιμη." };
const ST_L: Record<string, string> = { active: "ενεργή", pending: "προς έγκριση", rejected: "απορρίφθηκε" };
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
            <div className="two"><div><label htmlFor="pplan">Πακέτο</label><input id="pplan" name="plan" defaultValue={l.plan ?? ""} /></div>
              <div><label htmlFor="pmrr">Μηνιαίο ποσό (€)</label><input id="pmrr" name="mrr" inputMode="decimal" defaultValue={l.mrr ?? ""} /></div></div>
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
            {([["phone", "Τηλέφωνο", l.phone], ["mail", "Email", l.email], ["pin", "Διεύθυνση", l.address], ["globe", "Ιστοσελίδα", l.website], ["facebook", "Facebook", l.facebook], ["instagram", "Instagram", l.instagram], ["tiktok", "TikTok", l.tiktok], ["store", "Ανταγωνιστές", l.platforms?.length ? platformsText(l) : null], ["shield", "Άδεια", CONSENT[l.consent] + (l.consent_note ? ` (${l.consent_note})` : "")], ["cal", "Επόμενη ενέργεια", l.next_action ? `${l.next_action}${l.next_at ? ` · ${fmtDate(l.next_at)}` : ""}` : l.next_at ? fmtDate(l.next_at) : null], ["euro", "Πακέτο", l.plan ? `${l.plan}${l.mrr ? ` · ${Number(l.mrr).toLocaleString("el-GR", { style: "currency", currency: "EUR" })}/μήνα` : ""}` : l.mrr ? `${l.mrr} €/μήνα` : null], ["note", "Σημειώσεις", l.notes], ["clock", "Καταχώριση", fmtDate(l.created_at.slice(0, 10))]] as [IconName, string, string | null][])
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
