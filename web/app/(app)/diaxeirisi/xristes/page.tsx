import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { type AdminUser as U, ROLES, ROLE_L, GROUPS, readFilter, applyFilter, filterQuery } from "@/lib/adminUsers";
import Icon from "@/components/Icon";
import "../../garage.css";
import "../../epixeirisi/biz.css";
import "../admin.css";

export const metadata: Metadata = { title: "Χρήστες" };

const ST_L: Record<string, string> = { active: "ενεργή", pending: "προς έγκριση", rejected: "απορρίφθηκε", suspended: "σε αναστολή" };
const dt = (s: string | null) => (s ? new Date(s).toLocaleDateString("el-GR", { day: "numeric", month: "short", year: "2-digit" }) : "—");

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; rolos?: string; omada?: string; test?: string }> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const f = readFilter(sp);
  const { q, role, test: showTest } = f;
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_users");
  const all = ((data ?? []) as U[]).filter((u) => showTest || !u.test);
  const counts = Object.fromEntries(ROLES.map(([k]) => [k, k ? all.filter((u) => u.role === k).length : all.length]));
  const rows = applyFilter(all, f);
  const href = (o: Record<string, string>) => `/diaxeirisi/xristes${filterQuery(f, o)}`;
  const groups = GROUPS.filter((g) => g.roles.includes(role));
  const Biz = ({ u }: { u: U }) => u.business ? (
    <span>{u.business_slug && u.business_status === "active" ? <Link href={`/epixeiriseis/${u.business_slug}`}>{u.business}</Link> : u.business}{u.business_status ? <small className="meta"> · {ST_L[u.business_status] ?? u.business_status}</small> : null}</span>
  ) : null;

  return (
    <>
      <h1>Χρήστες</h1>
      <form className="crm-tools" action="/diaxeirisi/xristes">
        <label className="sr-only" htmlFor="q">Αναζήτηση</label>
        <input id="q" name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Όνομα, email, τηλέφωνο ή επιχείρηση" />
        {role ? <input type="hidden" name="rolos" value={role} /> : null}
        {showTest ? <input type="hidden" name="test" value="1" /> : null}
        <button className="btn sm crm-apply">Αναζήτηση</button>
      </form>
      <div className="chips crm-chips">
        {ROLES.map(([k, l]) => (
          <Link key={k} href={href({ rolos: k, omada: "" })} className={`chip${role === k ? " on" : ""}`}>{l} <small>{counts[k]}</small></Link>
        ))}
        <Link href={href({ test: showTest ? "" : "1" })} className={`chip${showTest ? " on" : ""}`}>{showTest ? "Με δοκιμαστικούς" : "Χωρίς δοκιμαστικούς"}</Link>
      </div>
      <div className="chips crm-chips um-groups" aria-label="Ομάδα">
        {groups.map((g) => <Link key={g.k} href={href({ omada: f.group === g.k ? "" : g.k })} className={`chip${f.group === g.k ? " on" : ""}`}>{g.l}</Link>)}
      </div>
      <div className="um-bar">
        <p className="meta crm-count">{rows.length} {rows.length === 1 ? "χρήστης" : "χρήστες"}</p>
        {rows.length ? <Link className="btn sm" href={`/diaxeirisi/xristes/mazika${filterQuery(f)}`}><Icon n="mail" s={18} /> Μήνυμα σε {rows.length === 1 ? "1 χρήστη" : `${rows.length} χρήστες`}</Link> : null}
      </div>

      <ul className="adm-users crm-list">
        {rows.map((u) => (
          <li key={u.id} className="panel">
            <div className="adm-u-h"><Link className="adm-u-n" href={`/diaxeirisi/xristes/${u.id}`}><b>{u.name || "Χωρίς όνομα"}</b></Link><span className={`adm-role r-${u.role}`}>{ROLE_L[u.role] ?? u.role}</span>{u.test ? <span className="adm-role">δοκιμή</span> : null}</div>
            <div className="meta adm-u-c">{u.email ? <a href={`mailto:${u.email}`}>{u.email}</a> : null}{u.news_opt_out ? <span title="Δεν θέλει ενημερωτικά email">🔕</span> : null}{u.phone ? <a href={`tel:${u.phone}`}>{u.phone}</a> : null}</div>
            <Biz u={u} />
            <div className="crm-nums">
              {u.role !== "business" ? <><span><b>{u.cars}</b> αυτοκ.</span><span><b>{u.jobs}</b> εργασίες</span></> : null}
              <span><b>{u.bookings}</b> ραντεβού</span><span><b>{u.logins}</b> συνδέσεις</span>
            </div>
            <div className="meta">Εγγραφή {dt(u.created_at)} · Τελευταία σύνδεση {dt(u.last_sign_in_at)}</div>
            <Link className="btn ghost sm" href={`/diaxeirisi/xristes/${u.id}#minima`}>Μήνυμα</Link>
          </li>
        ))}
      </ul>

      <div className="crm-table-w">
        <table className="crm-table">
          <thead><tr><th>Χρήστης</th><th>Ρόλος</th><th>Επαφή</th><th className="n">Αυτοκ.</th><th className="n">Εργασίες</th><th className="n">Ραντεβού</th><th className="n">Συνδέσεις</th><th>Εγγραφή</th><th>Τελ. σύνδεση</th><th><span className="sr-only">Ενέργειες</span></th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td><Link className="adm-u-n" href={`/diaxeirisi/xristes/${u.id}`}><b>{u.name || "Χωρίς όνομα"}</b></Link>{u.business ? <div><Biz u={u} /></div> : null}</td>
                <td>{ROLE_L[u.role] ?? u.role}{u.test ? <div className="meta">δοκιμή</div> : null}</td>
                <td>{u.email ? <div><a href={`mailto:${u.email}`}>{u.email}</a></div> : null}{u.phone ? <div className="meta">{u.phone}</div> : null}</td>
                <td className="n">{u.cars}</td><td className="n">{u.jobs}</td><td className="n">{u.bookings}</td><td className="n">{u.logins}</td>
                <td>{dt(u.created_at)}</td><td>{dt(u.last_sign_in_at)}</td><td><Link className="btn ghost sm" href={`/diaxeirisi/xristes/${u.id}#minima`}>Μήνυμα</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length ? <p className="meta">Κανένας χρήστης με αυτά τα κριτήρια.</p> : null}
    </>
  );
}
