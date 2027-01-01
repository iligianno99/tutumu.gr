import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import { STAGE_L, HEAT_L } from "@/lib/leads";
import { fmtDate } from "@/lib/cars";
import { ignoreDup, mergeLeads } from "../actions";
import { H } from "../Bits";
import "../../admin.css";

export const metadata: Metadata = { title: "Διπλοεγγραφές", robots: { index: false } };

type Row = { id: string; name: string; area: string | null; type: string | null; phone: string | null; email: string | null; instagram: string | null; source: string | null; stage: string; heat: string; business_id: string | null; created_at: string; next_action: string | null; next_at: string | null };
const COLS = "id, name, area, type, phone, email, instagram, source, stage, heat, business_id, created_at, next_action, next_at";

// Leads that look like the same business (admin_lead_dups, migration 144): same phone, email, Instagram, or name + area.
export default async function Dups({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const supabase = await createClient();
  const pairs = ((await supabase.rpc("admin_lead_dups")).data ?? []) as { a: string; b: string; why: string[] }[];
  const ids = [...new Set(pairs.flatMap((p) => [p.a, p.b]))];
  const [{ data: ld }, { data: ev }] = ids.length
    ? await Promise.all([supabase.from("leads").select(COLS).in("id", ids), supabase.from("lead_events").select("lead_id").in("lead_id", ids).neq("kind", "system").limit(5000)])
    : [{ data: [] }, { data: [] }];
  const byId = new Map(((ld ?? []) as Row[]).map((r) => [r.id, r]));
  const evN = new Map<string, number>();
  for (const e of (ev ?? []) as { lead_id: string }[]) evN.set(e.lead_id, (evN.get(e.lead_id) ?? 0) + 1);
  // The one with more history (then linked business, then older) is offered as the one to keep first.
  const weight = (r: Row) => (r.business_id ? 1000 : 0) + (evN.get(r.id) ?? 0) * 10 - new Date(r.created_at).getTime() / 1e13;
  const list = pairs.map((p) => ({ ...p, x: byId.get(p.a), y: byId.get(p.b) })).filter((p) => p.x && p.y)
    .map((p) => (weight(p.y!) > weight(p.x!) ? { ...p, x: p.y!, y: p.x! } : { ...p, x: p.x!, y: p.y! }));

  const Side = ({ r, other }: { r: Row; other: Row }) => (
    <div className="dp-side">
      <Link href={`/diaxeirisi/leads/${r.id}`}><b>{r.name}</b></Link>
      <dl>
        <dt>Στάδιο</dt><dd>{STAGE_L[r.stage] ?? r.stage} · {HEAT_L[r.heat] ?? r.heat}</dd>
        {r.area ? <><dt>Περιοχή</dt><dd>{r.area}</dd></> : null}
        {r.phone ? <><dt>Τηλέφωνο</dt><dd>{r.phone}</dd></> : null}
        {r.email ? <><dt>Email</dt><dd>{r.email}</dd></> : null}
        {r.instagram ? <><dt>Instagram</dt><dd>{r.instagram}</dd></> : null}
        {r.source ? <><dt>Πηγή</dt><dd>{r.source}</dd></> : null}
        <dt>Ιστορικό</dt><dd>{evN.get(r.id) ?? 0} επαφές · από {fmtDate(r.created_at.slice(0, 10))}</dd>
        {r.business_id ? <><dt>Tutumu</dt><dd>Συνδεδεμένο με επιχείρηση</dd></> : null}
      </dl>
      <form action={mergeLeads}>
        <Pending /><input type="hidden" name="keep" value={r.id} /><input type="hidden" name="drop" value={other.id} /><input type="hidden" name="back" value="/diaxeirisi/leads/dipla" />
        <ConfirmSubmit className="btn ok sm" label={<><Icon n="check" s={15} /> Κράτα αυτό, ένωσε το άλλο</>} title="Ένωση leads;" confirm="Ένωση" cancel="Τα κρατάω χωριστά">
          <p>Το «{other.name}» θα σβηστεί. Το ιστορικό του ({evN.get(other.id) ?? 0} επαφές), οι ευκαιρίες και οι πληρωμές του περνούν στο «{r.name}», και όσα στοιχεία λείπουν από το «{r.name}» (τηλέφωνο, email, Instagram…) συμπληρώνονται από αυτό.</p>
          <p className="meta">Ο σύνδεσμος εγγραφής και η έτοιμη σελίδα του «{other.name}» σταματούν να λειτουργούν· μένουν του «{r.name}».</p>
        </ConfirmSubmit>
      </form>
    </div>
  );

  return (
    <div className="pd">
      <BackLink href="/diaxeirisi/leads?v=simera" label="CRM" />
      <h1>Διπλοεγγραφές</h1>
      <Notice error={sp.error} info={sp.ok === "merged" ? "Ενώθηκαν. Το ιστορικό πέρασε στο lead που κράτησες." : undefined} />
      <p className="meta">Leads με ίδιο τηλέφωνο, email, Instagram ή ίδιο όνομα στην ίδια περιοχή. Διάλεξε ποιο κρατάς· το άλλο ενώνεται μέσα του. Πρώτο δείχνεται αυτό με το περισσότερο ιστορικό.</p>
      {list.length ? (
        <section className="panel">
          <H i="users" n={list.length}>Πιθανά διπλά</H>
          <ul className="dp-list">{list.map((p) => (
            <li key={`${p.a}-${p.b}`} className="dp-pair">
              <div className="dp-why">{p.why.map((w) => <span key={w} className="chip on">{w}</span>)}</div>
              <div className="dp-cols"><Side r={p.x} other={p.y} /><Side r={p.y} other={p.x} /></div>
              <form action={ignoreDup} className="dp-foot"><Pending /><input type="hidden" name="a" value={p.a} /><input type="hidden" name="b" value={p.b} /><input type="hidden" name="back" value="/diaxeirisi/leads/dipla" />
                <button className="btn ghost sm"><Icon n="x" s={15} /> Δεν είναι διπλό</button>
              </form>
            </li>
          ))}</ul>
        </section>
      ) : <section className="panel"><p className="meta"><Icon n="check" s={16} /> Δεν βρέθηκαν διπλοεγγραφές.</p></section>}
    </div>
  );
}
