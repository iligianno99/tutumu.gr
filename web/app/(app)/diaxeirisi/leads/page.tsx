import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import { LEAD_COLS, LOST, STAGES, STAGE_L, conversions, type Lead } from "@/lib/leads";
import { addDays } from "@/lib/bookings";
import { fmtDate, today } from "@/lib/cars";
import "../../garage.css";
import "../../epixeirisi/biz.css";
import "../admin.css";

export const metadata: Metadata = { title: "Leads" };

type SP = { q?: string; stadio?: string; p?: string; ok?: string; error?: string };
const PERIODS: [string, string][] = [["", "Όλα"], ["30", "30 ημέρες"], ["90", "90 ημέρες"]];
const OKS: Record<string, string> = { deleted: "Το lead διαγράφηκε." };
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const now = today();
  const supabase = await createClient();
  const { data } = await supabase.from("leads").select(LEAD_COLS).order("created_at", { ascending: false }).limit(2000);
  const all = (data ?? []) as Lead[];
  const period = PERIODS.some(([k]) => k === sp.p) ? sp.p ?? "" : "";
  const since = period ? addDays(now, -Number(period)) : "";
  const inPeriod = since ? all.filter((l) => l.created_at.slice(0, 10) >= since) : all;
  const c = conversions(inPeriod);

  const q = (sp.q ?? "").trim().toLowerCase();
  const stage = [...STAGES.map((s) => s.k), "lost", "open"].includes(sp.stadio ?? "") ? sp.stadio! : "";
  const counts: Record<string, number> = Object.fromEntries([...STAGES, LOST].map((s) => [s.k, all.filter((l) => l.stage === s.k).length]));
  const rows = all.filter((l) => (!stage || (stage === "open" ? ["new", "contacted", "demo"].includes(l.stage) : l.stage === stage))
    && (!q || [l.name, l.area, l.contact_name, l.phone, l.email, l.type].some((v) => v?.toLowerCase().includes(q))));
  const todo = all.filter((l) => l.next_at && l.next_at <= now && !["lost", "paying"].includes(l.stage)).sort((a, b) => a.next_at!.localeCompare(b.next_at!));
  const href = (o: Record<string, string>) => {
    const p = new URLSearchParams({ ...(q ? { q } : {}), ...(stage ? { stadio: stage } : {}), ...(period ? { p: period } : {}), ...o });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    return `/diaxeirisi/leads${p.size ? `?${p}` : ""}`;
  };
  const steps: [string, number, number][] = [["Leads", c.n, c.n], ["Επαφή", c.contacted, c.n], ["Εγγραφή", c.signed, c.contacted], ["Ενεργή", c.active, c.signed], ["Πληρώνει", c.paying, c.active]];
  const Next = ({ l }: { l: Lead }) => l.next_at || l.next_action ? (
    <span className={`ld-next${l.next_at && l.next_at < now ? " late" : l.next_at === now ? " today" : ""}`}><Icon n="cal" s={14} /> {l.next_action || "Επόμενη ενέργεια"}{l.next_at ? ` · ${l.next_at === now ? "σήμερα" : fmtDate(l.next_at)}` : ""}</span>
  ) : null;

  return (
    <>
      <div className="ld-top"><h1>Leads</h1><Link className="btn sm" href="/diaxeirisi/leads/neo"><Icon n="plus" s={18} /> Νέο lead</Link></div>
      <Notice error={sp.error} info={sp.ok ? OKS[sp.ok] ?? (/^\d+$/.test(sp.ok) ? `Προστέθηκαν ${sp.ok} leads.` : undefined) : undefined} />

      <section className="panel">
        <div className="ld-h"><h2>Μετατροπές</h2>
          <div className="chips crm-chips" role="group" aria-label="Περίοδος">{PERIODS.map(([k, l]) => <Link key={k} href={href({ p: k })} className={`chip${period === k ? " on" : ""}`}>{l}</Link>)}</div>
        </div>
        <ol className="ld-conv">
          {steps.map(([l, n, of], i) => (
            <li key={l} className={i === 4 ? "pay" : ""}>
              <b>{n}</b><span>{l}</span>
              {i > 0 ? <small>{pct(n, of)}% από «{steps[i - 1][0]}»</small> : <small>{since ? `από ${fmtDate(since)}` : "συνολικά"}</small>}
            </li>
          ))}
        </ol>
        <p className="meta">Από lead σε εγγραφή: <b>{pct(c.signed, c.n)}%</b> · σε πελάτη που πληρώνει: <b>{pct(c.paying, c.n)}%</b> · χάθηκαν {c.lost} · μηνιαία έσοδα <b>{c.mrr.toLocaleString("el-GR", { style: "currency", currency: "EUR" })}</b></p>
      </section>

      {todo.length ? (
        <section className="panel ld-todo">
          <h2>Για σήμερα <small className="meta">{todo.length}</small></h2>
          <ul>{todo.slice(0, 8).map((l) => <li key={l.id}><Link href={`/diaxeirisi/leads/${l.id}`}><b>{l.name}</b><Next l={l} /></Link></li>)}</ul>
        </section>
      ) : null}

      <form className="crm-tools" action="/diaxeirisi/leads">
        <label className="sr-only" htmlFor="q">Αναζήτηση</label>
        <input id="q" name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Όνομα, περιοχή, τηλέφωνο, email" />
        {stage ? <input type="hidden" name="stadio" value={stage} /> : null}
        <button className="btn sm crm-apply">Αναζήτηση</button>
      </form>
      <div className="chips crm-chips">
        <Link href={href({ stadio: "" })} className={`chip${!stage ? " on" : ""}`}>Όλα <small>{all.length}</small></Link>
        <Link href={href({ stadio: "open" })} className={`chip${stage === "open" ? " on" : ""}`}>Ανοιχτά <small>{counts.new + counts.contacted + counts.demo}</small></Link>
        {[...STAGES, LOST].map((s) => <Link key={s.k} href={href({ stadio: s.k })} className={`chip${stage === s.k ? " on" : ""}`}>{s.l} <small>{counts[s.k]}</small></Link>)}
      </div>
      <p className="meta crm-count">{rows.length} leads</p>

      <ul className="ld-list">
        {rows.map((l) => (
          <li key={l.id}>
            <Link href={`/diaxeirisi/leads/${l.id}`} className="panel">
              <div className="ld-row"><b>{l.name}</b><span className={`ld-st s-${l.stage}`}>{STAGE_L[l.stage]}</span></div>
              <div className="meta">{[l.type, l.area, l.contact_name].filter(Boolean).join(" · ") || "—"}</div>
              <Next l={l} />
              {l.do_not_contact ? <span className="crm-warn">Όχι επικοινωνία</span> : null}
            </Link>
          </li>
        ))}
      </ul>
      {!rows.length ? <p className="meta">{all.length ? "Κανένα lead με αυτά τα κριτήρια." : "Δεν υπάρχουν leads ακόμα. Πρόσθεσε το πρώτο ή κάνε εισαγωγή από λίστα."}</p> : null}
    </>
  );
}
