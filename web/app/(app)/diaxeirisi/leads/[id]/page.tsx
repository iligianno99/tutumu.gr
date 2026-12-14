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
import { CONSENT, KINDS, KIND_L, LEAD_COLS, LOST_REASONS, RECONTACT, STAGES, STAGE_L, aging, contactLinks, isOpen, leadLink, mapsLink, pitch, stageIx, type Lead } from "@/lib/leads";
import { fmtDate, today } from "@/lib/cars";
import { deleteLead, linkBusiness, logContact, setStage, updateLead } from "../actions";
import LeadFields from "../LeadFields";
import "../../../garage.css";
import "../../../epixeirisi/biz.css";
import "../../admin.css";

export const metadata: Metadata = { title: "Lead" };

type SP = { ok?: string; error?: string; edit?: string; xathike?: string; plironei?: string };
const OKS: Record<string, string> = { new: "Το lead αποθηκεύτηκε. Στείλε του τον σύνδεσμο εγγραφής.", saved: "Αποθηκεύτηκε.", stage: "Το στάδιο άλλαξε.", log: "Η επαφή καταγράφηκε.", link: "Συνδέθηκε." };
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
      <div className="ld-top"><h1>{l.name}</h1><span className={`ld-st s-${l.stage}`}>{STAGE_L[l.stage]}</span></div>
      <p className="meta">{[l.type, l.area, l.contact_name].filter(Boolean).join(" · ")}{l.source ? ` · πηγή: ${l.source}` : ""}{l.address || l.area ? <> · <a href={mapsLink(l)} target="_blank" rel="noopener">Χάρτης</a></> : null}</p>
      <Notice error={sp.error} info={sp.ok ? OKS[sp.ok] : undefined} />
      {isOpen(l.stage) && !l.next_at ? <p className="ld-nonext-bar"><b>Χωρίς επόμενο βήμα.</b> <a href="#log">Όρισε τι κάνεις μετά και πότε</a>.</p> : null}
      {blocked ? <p className="err">Ζήτησε να μην επικοινωνήσουμε ξανά. Οι ενέργειες επικοινωνίας είναι κρυφές.</p> : null}

      <section className="panel">
        <div className="ld-h"><h2>Στάδιο</h2>{isOpen(l.stage) ? <span className={`ld-age ${age.tone}`}>{age.days ? `${age.days} ${age.days === 1 ? "μέρα" : "μέρες"} σε αυτό το στάδιο` : "Από σήμερα σε αυτό το στάδιο"}</span> : null}</div>
        <ol className="ld-steps">
          {STAGES.map((s, i) => {
            const done = l.stage !== "lost" && i <= cur;
            const auto = s.k === "signed" || s.k === "active";
            return (
              <li key={s.k} className={`${done ? "done" : ""}${i === cur ? " cur" : ""}`}>
                {s.k === "paying" && l.stage !== "paying" ? (
                  <Link href={`/diaxeirisi/leads/${l.id}?plironei=1#stage-pay`} className="ld-step"><span className="ld-n">{i + 1}</span><span><b>{s.l}</b><small>{s.d}</small></span></Link>
                ) : (
                  <form action={setStage}><Pending /><input type="hidden" name="id" value={l.id} /><input type="hidden" name="stage" value={s.k} />
                    <button className="ld-step" disabled={i === cur} title={auto ? "Γίνεται και αυτόματα" : undefined}><span className="ld-n">{done ? "✓" : i + 1}</span><span><b>{s.l}</b><small>{s.d}</small></span></button>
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
            <button className="btn sm">Έγινε πελάτης</button>
          </form>
        ) : null}
        {l.stage === "lost" ? <p className="err">Χάθηκε{l.lost_at ? ` στις ${fmtDate(l.lost_at.slice(0, 10))}` : ""}: {l.lost_reason}{l.next_at ? ` · επανεπικοινωνία ${fmtDate(l.next_at)}` : ""}</p> : sp.xathike ? (
          <form action={setStage} className="ld-sub" id="lost"><Pending /><input type="hidden" name="id" value={l.id} /><input type="hidden" name="stage" value="lost" />
            <fieldset className="ld-fs"><legend>Γιατί χάθηκε;</legend>
              <div className="chips ld-kinds">{LOST_REASONS.map(([k, t]) => <label key={k} className="chip"><input type="radio" name="lost_code" value={k} required /> {t}</label>)}</div>
            </fieldset>
            <label htmlFor="lost_reason">Λεπτομέρειες (προαιρετικά)</label><input id="lost_reason" name="lost_reason" maxLength={300} placeholder="π.χ. του φαίνεται ακριβό το Pro" />
            <label htmlFor="recontact">Να το ξαναδοκιμάσουμε;</label>
            <select id="recontact" name="recontact" defaultValue="90">{RECONTACT.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
            <p className="meta">Τα χαμένα leads συχνά επιστρέφουν: η επανεπικοινωνία εμφανίζεται στο «Σήμερα» την ημέρα της.</p>
            <button className="btn sm danger">Σήμανση ως χαμένο</button>
          </form>
        ) : <Link className="ld-lost" href={`/diaxeirisi/leads/${l.id}?xathike=1#lost`}>Σήμανση ως χαμένο</Link>}
        {l.stage === "lost" ? <p className="meta">Πάτα ένα στάδιο για να το ανοίξεις ξανά.</p> : null}
      </section>

      {!blocked ? (
        <section className="panel">
          <h2>Επικοινωνία</h2>
          <div className="ld-acts">
            {contacts.map(([k, label, ic]) => links[k] ? <a key={k} className="btn ghost sm" href={links[k]} target={k === "whatsapp" ? "_blank" : undefined} rel="noopener"><Icon n={ic} s={18} /> {label}</a> : null)}
            {!l.phone && !l.email ? <p className="meta">Πρόσθεσε τηλέφωνο ή email για να επικοινωνήσεις.</p> : null}
          </div>
          <p className="meta">WhatsApp, SMS και email ανοίγουν με έτοιμο μήνυμα και τον προσωπικό σύνδεσμο εγγραφής. Μετά κατέγραψε την επαφή παρακάτω.{l.consent === "cold" ? " Κρύο lead: μόνο προσωπικά μηνύματα, όχι μαζικά." : ""}</p>
          <h3>Σύνδεσμος εγγραφής</h3>
          <CopyLink url={leadLink(l.token)} />
          <p className="meta">Όποιος γραφτεί από αυτόν συνδέεται αυτόματα με αυτό το lead και το στάδιο γίνεται «Εγγράφηκε».</p>
          <details className="ld-pitch"><summary>Έτοιμο μήνυμα</summary><textarea readOnly rows={5} defaultValue={pitch(l)} aria-label="Έτοιμο μήνυμα" /></details>
        </section>
      ) : null}

      <section className="panel" id="log">
        <h2>Καταγραφή επαφής</h2>
        <form action={logContact}><Pending /><input type="hidden" name="id" value={l.id} />
          <div className="chips ld-kinds" role="radiogroup" aria-label="Τρόπος">
            {KINDS.map(([k, label], i) => <label key={k} className="chip"><input type="radio" name="kind" value={k} defaultChecked={i === 0} /> {label}</label>)}
          </div>
          <label htmlFor="body">Τι ειπώθηκε</label>
          <textarea id="body" name="body" rows={3} placeholder="π.χ. Ενδιαφέρεται, να ξαναπάρω μετά τις γιορτές" />
          <div className="two">
            <div><label htmlFor="lnext">Επόμενη ενέργεια</label><input id="lnext" name="next_action" defaultValue={l.next_action ?? ""} placeholder="π.χ. Παρουσίαση στο συνεργείο" /></div>
            <div><label htmlFor="lnext_at">Πότε</label><DateInput id="lnext_at" name="next_at" defaultValue={l.next_at && l.next_at > now ? l.next_at : ""} min={now} required={isOpen(l.stage)} /></div>
          </div>
          <button className="btn" style={{ marginTop: 12 }}>Καταγραφή</button>
        </form>
      </section>

      <section className="panel">
        <h2>Επιχείρηση στο Tutumu</h2>
        {biz ? (
          <>
            <p><b>{biz.status === "active" ? <Link href={`/epixeiriseis/${biz.slug}`}>{biz.name}</Link> : biz.name}</b> <span className="meta">· {ST_L[biz.status] ?? biz.status} · εγγραφή {fmtDate(biz.created_at.slice(0, 10))}</span></p>
            <div className="crm-nums"><span><b>{Number((biz.stats as Record<string, number> | null)?.views ?? 0)}</b> προβολές</span><span><b>{bookings}</b> ραντεβού</span><span><b>{biz.review_count}</b> κριτικές</span></div>
            {biz.status === "pending" ? <p className="meta"><Link href="/diaxeirisi/epixeiriseis?k=pending">Έγκριση της σελίδας</Link>: το lead γίνεται «Ενεργή» αυτόματα.</p> : null}
          </>
        ) : (
          <form action={linkBusiness}><Pending /><input type="hidden" name="id" value={l.id} />
            <p className="meta">Δεν έχει συνδεθεί ακόμα. Αν γράφτηκε χωρίς τον σύνδεσμο, διάλεξέ την:</p>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <select name="business_id" required aria-label="Επιχείρηση" style={{ flex: 1, minWidth: 200 }}><option value="">Διάλεξε επιχείρηση</option>{freeBiz.map((b) => <option key={b.id} value={b.id}>{b.name}{b.area ? ` · ${b.area}` : ""}</option>)}</select>
              <button className="btn sm">Σύνδεση</button>
            </div>
          </form>
        )}
      </section>

      <section className="panel">
        <div className="ld-h"><h2>Στοιχεία</h2>{sp.edit ? null : <Link className="btn ghost sm" href={`/diaxeirisi/leads/${l.id}?edit=1`}><Icon n="edit" s={16} /> Αλλαγή</Link>}</div>
        {sp.edit ? (
          <form action={updateLead}><Pending /><input type="hidden" name="id" value={l.id} />
            <LeadFields l={l} />
            <div className="row" style={{ gap: 8, marginTop: 14 }}><button className="btn">Αποθήκευση</button><Link className="btn ghost" href={`/diaxeirisi/leads/${l.id}`}>Άκυρο</Link></div>
          </form>
        ) : (
          <dl className="ld-dl">
            {([["Τηλέφωνο", l.phone], ["Email", l.email], ["Διεύθυνση", l.address], ["Ιστοσελίδα", l.website], ["Άδεια", CONSENT[l.consent] + (l.consent_note ? ` (${l.consent_note})` : "")], ["Επόμενη ενέργεια", l.next_action ? `${l.next_action}${l.next_at ? ` · ${fmtDate(l.next_at)}` : ""}` : l.next_at ? fmtDate(l.next_at) : null], ["Πακέτο", l.plan ? `${l.plan}${l.mrr ? ` · ${Number(l.mrr).toLocaleString("el-GR", { style: "currency", currency: "EUR" })}/μήνα` : ""}` : l.mrr ? `${l.mrr} €/μήνα` : null], ["Σημειώσεις", l.notes], ["Καταχώριση", fmtDate(l.created_at.slice(0, 10))]] as [string, string | null][])
              .filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        )}
      </section>

      <section className="panel">
        <h2>Ιστορικό</h2>
        {events?.length ? (
          <ol className="ld-tl">
            {events.map((e) => (
              <li key={e.id} className={`k-${e.kind}`}>
                <div><b>{e.kind === "stage" ? `${STAGE_L[e.from_stage ?? ""] ?? "—"} → ${STAGE_L[e.to_stage ?? ""] ?? "—"}` : KIND_L[e.kind] ?? e.kind}</b> <small className="meta">{when(e.at)}</small></div>
                {e.body ? <p>{e.body}</p> : null}
              </li>
            ))}
          </ol>
        ) : <p className="meta">Καμία επαφή ακόμα.</p>}
      </section>

      <details className="ld-del">
        <summary>Διαγραφή lead</summary>
        <form action={deleteLead}><Pending /><input type="hidden" name="id" value={l.id} /><p className="meta">Διαγράφεται μαζί με όλο το ιστορικό. Δεν αναιρείται.</p><button className="btn sm danger">Οριστική διαγραφή</button></form>
      </details>
    </div>
  );
}
