import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { type AdminUser, readFilter, applyFilter, filterQuery, describe, MSG_LINKS } from "@/lib/adminUsers";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import Icon from "@/components/Icon";
import MailQuota from "@/components/MailQuota";
import { sendBulk } from "../actions";
import "../../../garage.css";
import "../../../epixeirisi/biz.css";
import "../../admin.css";

export const metadata: Metadata = { title: "Μαζικό μήνυμα", robots: { index: false } };
export const maxDuration = 60;

type B = { id: string; subject: string; audience: string; inapp: boolean; email: boolean; recipients: number; emails: number; sent: number; failed: number; created_at: string };
const when = (s: string) => new Date(s).toLocaleString("el-GR", { timeZone: "Europe/Athens", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const f = readFilter(await searchParams as Record<string, string | string[] | undefined>);
  const supabase = await createClient();
  const [{ data }, { data: past }] = await Promise.all([
    supabase.rpc("admin_users"),
    supabase.from("admin_broadcasts").select("id, subject, audience, inapp, email, recipients, emails, sent, failed, created_at").order("created_at", { ascending: false }).limit(10),
  ]);
  const rows = applyFilter((data ?? []) as AdminUser[], f);
  const withEmail = rows.filter((u) => u.email && !u.news_opt_out).length;
  const optedOut = rows.filter((u) => u.news_opt_out).length;
  // Prefill from «Στείλε στους οδηγούς» on /diaxeirisi/chrisima (owner 01/01/2027): nothing is sent until the admin presses Αποστολή.
  const pre = { subject: (sp.thema ?? "").slice(0, 200), body: (sp.keimeno ?? "").slice(0, 4000), link: sp.syndesmos?.startsWith("/") ? sp.syndesmos.slice(0, 300) : "" };
  const links0 = MSG_LINKS[f.role] ?? MSG_LINKS[""];
  const links: [string, string][] = pre.link && !links0.some(([v]) => v === pre.link) ? [[pre.link, "Το άρθρο"], ...links0] : links0;
  const back = `/diaxeirisi/xristes${filterQuery(f)}`;
  const ok = sp.ok ? `Στάλθηκε σε ${sp.n ?? 0} ${sp.n === "1" ? "χρήστη" : "χρήστες"}${sp.e ? ` · email: ${sp.e} επιτυχία${sp.f && sp.f !== "0" ? `, ${sp.f} αποτυχία` : ""}` : ""}.` : undefined;

  return (
    <>
      <BackLink href={back} label="Χρήστες" />
      <h1>Μαζικό μήνυμα</h1>
      <Notice error={sp.error} info={ok} />

      <section className="panel">
        <h2>Παραλήπτες</h2>
        <p><b>{rows.length}</b> {rows.length === 1 ? "χρήστης" : "χρήστες"} · <span className="meta">{describe(f)}</span></p>
        <p className="meta">Με email: <b>{withEmail}</b>{optedOut ? ` · ${optedOut} δεν θέλουν ενημερωτικά email (παίρνουν μόνο την ειδοποίηση)` : ""}.</p>
        {rows.length ? (
          <details className="um-who"><summary>Δες ποιοι</summary>
            <ul>{rows.slice(0, 200).map((u) => <li key={u.id}>{u.name || "Χωρίς όνομα"} <span className="meta">· {u.email ?? "χωρίς email"}{u.news_opt_out ? " · 🔕" : ""}</span></li>)}</ul>
            {rows.length > 200 ? <p className="meta">…και {rows.length - 200} ακόμα</p> : null}
          </details>
        ) : null}
        <p className="meta"><Link href={back}>{f.sel.length ? "Αλλαγή επιλογής" : "Αλλαγή φίλτρων"}</Link></p>
      </section>

      <section className="panel">
        <MailQuota need={withEmail} />
      </section>

      {rows.length ? (
        <section className="panel">
          <h2>Μήνυμα</h2>
          <form action={sendBulk} className="um-form"><Pending />
            {[...new URLSearchParams(filterQuery(f, {}, true).slice(1))].map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)}
            <input type="hidden" name="expect" value={rows.length} />
            <fieldset className="um-ch">
              <legend>Αποστολή ως</legend>
              <label className="chip"><input type="checkbox" name="inapp" defaultChecked /> Ειδοποίηση στην εφαρμογή</label>
              <label className="chip"><input type="checkbox" name="email" defaultChecked={withEmail > 0} disabled={!withEmail} /> Email ({withEmail})</label>
            </fieldset>
            <label htmlFor="subject">Θέμα</label>
            <input id="subject" name="subject" required maxLength={200} defaultValue={pre.subject} placeholder="π.χ. Νέο: κλείσε ραντεβού online" />
            <label htmlFor="mbody">Μήνυμα</label>
            <textarea id="mbody" name="body" required rows={7} maxLength={4000} defaultValue={pre.body} placeholder={"Γράψε το μήνυμα. Αφήνε κενή γραμμή για νέα παράγραφο.\nΤο «👋 Γεια {όνομα}» μπαίνει αυτόματα στο email."} />
            <label htmlFor="link">Σύνδεσμος στο μήνυμα</label>
            <select id="link" name="link" defaultValue={pre.link}>{links.map(([v, l]) => <option key={v} value={v}>{l}{v ? ` (${v})` : ""}</option>)}</select>
            <p className="meta">Κάθε email έχει στο τέλος «Δεν θέλω τέτοια email». Όποιος το πατήσει δεν παίρνει ξανά μαζικά email, μόνο ειδοποιήσεις στην εφαρμογή.</p>
            <label className="check um-confirm"><input type="checkbox" name="confirm" required data-err="Επιβεβαίωσε την αποστολή." /> <span>Επιβεβαιώνω την αποστολή σε <b>{rows.length}</b> {rows.length === 1 ? "χρήστη" : "χρήστες"}</span></label>
            <button className="btn" style={{ marginTop: 12 }}>Αποστολή</button>
          </form>
        </section>
      ) : <p className="meta">Κανένας χρήστης με αυτά τα φίλτρα.</p>}

      {past?.length ? (
        <section className="panel">
          <h2>Προηγούμενες αποστολές</h2>
          <ul className="ld-tl">
            {(past as B[]).map((b) => (
              <li key={b.id}>
                <b>{b.subject}</b> <span className="meta">· {when(b.created_at)}</span>
                <div className="meta">{b.audience} · {b.recipients} παραλήπτες</div>
                <div className="um-st">
                  {b.inapp ? <span className="adm-role">ειδοποίηση</span> : null}
                  {b.email ? <span className="adm-role um-sent">email {b.sent}/{b.emails}</span> : null}
                  {b.failed ? <span className="adm-role um-failed">{b.failed} απέτυχαν</span> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
