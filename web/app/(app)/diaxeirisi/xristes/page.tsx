import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { type AdminUser as U, ROLES, ROLE_L, YN, PCT, PCT_OPTS, DAYS_OPTS, readFilter, applyFilter, filterQuery, filtersFor, activeCount, ynLabel } from "@/lib/adminUsers";
import Icon from "@/components/Icon";
import SelectBar from "@/components/SelectBar";
import "../../garage.css";
import "../../epixeirisi/biz.css";
import "../admin.css";

export const metadata: Metadata = { title: "Χρήστες" };

const ST_L: Record<string, string> = { active: "ενεργή", pending: "προς έγκριση", rejected: "απορρίφθηκε", suspended: "σε αναστολή" };
const dt = (s: string | null) => (s ? new Date(s).toLocaleDateString("el-GR", { day: "numeric", month: "short", year: "2-digit" }) : "—");

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin");
  const f = readFilter(await searchParams);
  f.sel = [];
  const { role, test: showTest } = f;
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_users");
  const all = ((data ?? []) as U[]).filter((u) => showTest || !u.test);
  const counts = Object.fromEntries(ROLES.map(([k]) => [k, k ? all.filter((u) => u.role === k).length : all.length]));
  const rows = applyFilter(all, f);
  const base = "/diaxeirisi/xristes";
  const href = (o: Record<string, string>) => `${base}${filterQuery(f, o)}`;
  const { yn, pct } = filtersFor(role);
  const nAct = activeCount(f);
  const keep = { ...(f.q ? { q: f.q } : {}), ...(showTest ? { test: "1" } : {}) };
  const roleHref = (k: string) => { const p = new URLSearchParams({ ...keep, ...(k ? { rolos: k } : {}) }).toString(); return `${base}${p ? `?${p}` : ""}`; };
  const hidden = (skip: string[]) => [...new URLSearchParams(filterQuery(f).slice(1))].filter(([k]) => !skip.includes(k)).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
  const usesDays = yn.some((x) => x.l.includes("{d}"));
  const Biz = ({ u }: { u: U }) => u.business ? (
    <span>{u.business_slug && u.business_status === "active" ? <Link href={`/epixeiriseis/${u.business_slug}`}>{u.business}</Link> : u.business}{u.business_status ? <small className="meta"> · {ST_L[u.business_status] ?? u.business_status}</small> : null}</span>
  ) : null;
  const Progress = ({ u }: { u: U }) => u.role === "owner" ? <span className="um-pct" title="Συμπλήρωση onboarding"><span className="um-track"><i style={{ width: `${u.onboarding}%` }} /></span>{u.onboarding}%</span>
    : u.role === "business" ? <span className="um-pct" title="Συμπλήρωση σελίδας"><span className="um-track"><i style={{ width: `${u.biz_complete}%` }} /></span>{u.biz_complete}%</span> : null;
  const Pick = ({ u }: { u: U }) => <input type="checkbox" name="u" value={u.id} form="sel" aria-label={`Επιλογή ${u.name || "χρήστη"}`} className="um-pick" />;

  return (
    <>
      <h1>Χρήστες</h1>
      <form className="sbox" action={base} role="search">
        <label className="sr-only" htmlFor="q">Αναζήτηση</label>
        <Icon n="search" s={18} />
        <input id="q" name="q" type="search" defaultValue={f.q} placeholder="Όνομα, email, τηλέφωνο ή επιχείρηση" />
        {hidden(["q"])}
        <button className="sbox-go" aria-label="Αναζήτηση"><Icon n="search" s={18} /><span>Αναζήτηση</span></button>
      </form>
      <div className="chips crm-chips">
        {ROLES.map(([k, l]) => <Link key={k} href={roleHref(k)} className={`chip${role === k ? " on" : ""}`}>{l} <small>{counts[k]}</small></Link>)}
        <Link href={href({ test: showTest ? "" : "1" })} className={`chip${showTest ? " on" : ""}`}>{showTest ? "Με δοκιμαστικούς" : "Χωρίς δοκιμαστικούς"}</Link>
      </div>

      <details className="panel um-filters" open={nAct > 0}>
        <summary><Icon n="search" s={18} /> Φίλτρα{nAct ? <span className="um-n">{nAct}</span> : null}</summary>
        <form action={base}>
          {f.q ? <input type="hidden" name="q" value={f.q} /> : null}
          {role ? <input type="hidden" name="rolos" value={role} /> : null}
          {showTest ? <input type="hidden" name="test" value="1" /> : null}
          {!role ? <p className="meta">Διάλεξε «Οδηγοί» ή «Επιχειρήσεις» για τα φίλτρα onboarding, ωραρίου και σελίδας.</p> : null}
          <div className="um-fgrid">
            {yn.map((x) => (
              <fieldset key={x.k} className="um-yn"><legend>{ynLabel(x, f.days, role)}</legend>
                <span className="um-seg">{([["", "Όλοι"], ["nai", "Ναι"], ["oxi", "Όχι"]] as const).map(([v, l]) => (
                  <label key={v}><input type="radio" name={x.k} value={v} defaultChecked={(f.yn[x.k] ?? "") === v} /><span>{l}</span></label>
                ))}</span>
              </fieldset>
            ))}
            {pct.map((x) => (
              <label key={x.k} className="um-f"><span>{x.l}</span>
                <select name={x.k} defaultValue={f.pct[x.k] ?? ""}>{PCT_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </label>
            ))}
            {usesDays ? (
              <label className="um-f"><span>Περίοδος για «συνδέθηκε / γράφτηκε»</span>
                <select name="meres" defaultValue={String(f.days)}>{DAYS_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </label>
            ) : null}
          </div>
          <div className="row" style={{ gap: 8, marginTop: 12 }}>
            <button className="btn sm">Εφαρμογή</button>
            {nAct ? <Link className="btn ghost sm" href={roleHref(role)}>Καθαρισμός</Link> : null}
          </div>
        </form>
      </details>

      {nAct ? (
        <div className="chips um-active">
          {YN.filter((x) => f.yn[x.k]).map((x) => <Link key={x.k} className="chip on" href={href({ [x.k]: "" })} aria-label={`Αφαίρεση φίλτρου ${ynLabel(x, f.days, role)}`}>{ynLabel(x, f.days, role)}: {f.yn[x.k] === "nai" ? "Ναι" : "Όχι"} ✕</Link>)}
          {PCT.filter((x) => f.pct[x.k]).map((x) => <Link key={x.k} className="chip on" href={href({ [x.k]: "" })}>{x.l}: {PCT_OPTS.find(([k]) => k === f.pct[x.k])?.[1]} ✕</Link>)}
        </div>
      ) : null}

      <div className="um-bar">
        <p className="meta crm-count">{rows.length} {rows.length === 1 ? "χρήστης" : "χρήστες"}</p>
        {rows.length ? <Link className="btn sm" href={`${base}/mazika${filterQuery(f)}`}><Icon n="mail" s={18} /> Μήνυμα σε {rows.length === 1 ? "1 χρήστη" : `όλους (${rows.length})`}</Link> : null}
      </div>

      <form id="sel" action={`${base}/mazika`}>{hidden([])}</form>
      {rows.length ? <SelectBar form="sel" total={rows.length} /> : null}

      <ul className="adm-users crm-list">
        {rows.map((u) => (
          <li key={u.id} className="panel">
            <div className="adm-u-h"><Pick u={u} /><Link className="adm-u-n" href={`${base}/${u.id}`}><b>{u.name || "Χωρίς όνομα"}</b></Link><span className={`adm-role r-${u.role}`}>{ROLE_L[u.role] ?? u.role}</span>{u.test ? <span className="adm-role">δοκιμή</span> : null}</div>
            <div className="meta adm-u-c">{u.email ? <a href={`mailto:${u.email}`}>{u.email}</a> : null}{u.news_opt_out ? <span title="Δεν θέλει ενημερωτικά email">🔕</span> : null}{u.phone ? <a href={`tel:${u.phone}`}>{u.phone}</a> : null}</div>
            <Biz u={u} />
            <div className="crm-nums">
              {u.role !== "business" ? <><span><b>{u.cars}</b> αυτοκ.</span><span><b>{u.jobs}</b> εργασίες</span></> : null}
              <span><b>{u.bookings}</b> ραντεβού</span><span><b>{u.logins}</b> συνδέσεις</span>
            </div>
            <Progress u={u} />
            <div className="meta">Εγγραφή {dt(u.created_at)} · Τελευταία σύνδεση {dt(u.last_sign_in_at)}</div>
            <Link className="btn ghost sm" href={`${base}/${u.id}#minima`}>Μήνυμα</Link>
          </li>
        ))}
      </ul>

      <div className="crm-table-w">
        <table className="crm-table">
          <thead><tr><th><span className="sr-only">Επιλογή</span></th><th>Χρήστης</th><th>Ρόλος</th><th>Επαφή</th><th className="n">Αυτοκ.</th><th className="n">Εργασίες</th><th className="n">Ραντεβού</th><th className="n">Συνδέσεις</th><th>Συμπλήρωση</th><th>Εγγραφή</th><th>Τελ. σύνδεση</th><th><span className="sr-only">Ενέργειες</span></th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td><Pick u={u} /></td>
                <td><Link className="adm-u-n" href={`${base}/${u.id}`}><b>{u.name || "Χωρίς όνομα"}</b></Link>{u.business ? <div><Biz u={u} /></div> : null}</td>
                <td>{ROLE_L[u.role] ?? u.role}{u.test ? <div className="meta">δοκιμή</div> : null}</td>
                <td>{u.email ? <div><a href={`mailto:${u.email}`}>{u.email}</a>{u.news_opt_out ? " 🔕" : ""}</div> : null}{u.phone ? <div className="meta">{u.phone}</div> : null}</td>
                <td className="n">{u.role === "business" ? "—" : u.cars}</td><td className="n">{u.role === "business" ? "—" : u.jobs}</td><td className="n">{u.bookings}</td><td className="n">{u.logins}</td>
                <td><Progress u={u} /></td>
                <td>{dt(u.created_at)}</td><td>{dt(u.last_sign_in_at)}</td><td><Link className="btn ghost sm" href={`${base}/${u.id}#minima`}>Μήνυμα</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length ? <p className="meta">Κανένας χρήστης με αυτά τα κριτήρια.</p> : null}
    </>
  );
}
