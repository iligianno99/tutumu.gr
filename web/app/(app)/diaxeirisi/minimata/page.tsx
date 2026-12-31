import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/cars";
import { AUDIENCES, fill, TPL_COLS, type Tpl } from "@/lib/emailTemplates";
import Log, { type LogData, type SmsInfo } from "./Log";
import Outreach from "./Outreach";
import { smsHook } from "@/lib/inbound";
import Sms, { type SmsPerson, type SmsRow } from "./Sms";
import Notice from "@/components/Notice";
import { liveGuides } from "@/lib/guides";
import { TPL_GROUPS, TPL_WHEN } from "@/lib/tplGroups";
import Icon from "@/components/Icon";
import "../admin.css";

export const metadata: Metadata = { title: "Μηνύματα" };

export default async function Page({ searchParams }: { searchParams: Promise<{ v?: string; d?: string; ok?: string; error?: string }> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const view = sp.v === "sms" ? "sms" : sp.v === "apostoles" ? "apostoles" : sp.v === "etoima" ? "etoima" : "keimena";
  const supabase = await createClient();
  const { data } = await supabase.from("email_templates").select(TPL_COLS).order("position");
  const all = (data ?? []) as Tpl[];
  const tabs = (
    <div className="nl-tabs" aria-label="Ενότητες">
      <Link href="/diaxeirisi/minimata" className={view === "keimena" ? "on" : undefined} aria-current={view === "keimena" ? "page" : undefined}>Κείμενα</Link>
      <Link href="/diaxeirisi/minimata?v=apostoles" className={view === "apostoles" ? "on" : undefined} aria-current={view === "apostoles" ? "page" : undefined}>Αποστολές</Link>
      <Link href="/diaxeirisi/minimata?v=sms" className={view === "sms" ? "on" : undefined} aria-current={view === "sms" ? "page" : undefined}>SMS</Link>
      <Link href="/diaxeirisi/minimata?v=etoima" className={view === "etoima" ? "on" : undefined} aria-current={view === "etoima" ? "page" : undefined}>Έτοιμα κείμενα</Link>
    </div>
  );
  if (view === "etoima") {
    return (
      <>
        <h1>Μηνύματα</h1>
        {tabs}
        <Outreach guides={liveGuides().map((g) => ({ slug: g.slug, title: g.title, desc: g.desc }))} />
      </>
    );
  }
  if (view === "sms") {
    const [{ data: st }, { data: rows }, { data: people }, hook] = await Promise.all([
      supabase.from("sms_settings").select("mode").maybeSingle(),
      supabase.from("sms_log").select("id, created_at, name, tpl, phone, body, status, reason, sent_at, clicked_at, delivery, retry_of").gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString()).order("created_at", { ascending: false }).limit(300),
      supabase.rpc("admin_sms_people"),
      smsHook(),
    ]);
    return (
      <>
        <h1>Μηνύματα</h1>
        {tabs}
        <Notice error={sp.error} info={sp.ok === "mode" ? "Αποθηκεύτηκε." : sp.ok === "hook" ? "Οι αναφορές παράδοσης SMS είναι ενεργές." : undefined} />
        <Sms hook={hook} mode={(st?.mode as string) ?? "off"} rows={(rows ?? []) as SmsRow[]} tpls={all} people={(people ?? []) as SmsPerson[]} />
      </>
    );
  }
  if (view === "apostoles") {
    const days = sp.d === "30" ? 30 : 7;
    const [{ data: log, error }, { data: st }, { data: ppl }, { data: slog }] = await Promise.all([
      supabase.rpc("admin_notification_log", { p_days: days, p_ahead: 7 }),
      supabase.from("sms_settings").select("mode").maybeSingle(),
      supabase.rpc("admin_sms_people"),
      supabase.from("sms_log").select("user_id, tpl, created_at, status, clicked_at").gte("created_at", new Date(Date.now() - days * 864e5).toISOString()).limit(2000),
    ]);
    const sms: SmsInfo = {
      mode: (st?.mode as string) ?? "off",
      people: Object.fromEntries(((ppl ?? []) as SmsPerson[]).map((p) => [p.id, { mobile: p.has_mobile, off: p.opt_out }])),
      log: (slog ?? []) as SmsInfo["log"],
    };
    return (
      <>
        <h1>Μηνύματα</h1>
        {tabs}
        {error || !log ? <p className="meta">Δεν φορτώθηκαν οι αποστολές.</p> : <Log data={log as LogData} tpls={all} sms={sms} />}
      </>
    );
  }
  return (
    <>
      <h1>Μηνύματα</h1>
      {tabs}
      <p className="meta">Τα αυτόματα μηνύματα του Tutumu (email και ειδοποιήσεις εφαρμογής). Ό,τι αλλάζεις εδώ ισχύει αμέσως, χωρίς αλλαγή κώδικα. Το ίδιο κείμενο εμφανίζεται και στις ειδοποιήσεις της εφαρμογής.</p>
      {AUDIENCES.map(([a, title, note]) => {
        const list = all.filter((t) => t.audience === a);
        if (!list.length) return null;
        return (
          <section key={a}>
            <h2 style={{ marginBottom: 2 }}>{title}</h2>
            <p className="meta" style={{ marginTop: 0 }}>{note}</p>
            {(() => {
              const groups = [...(TPL_GROUPS[a] ?? []), { key: "", title: "Άλλα", icon: "bell" as const }];
              return groups.map((g) => {
                const items = list.filter((t) => (g.key ? TPL_WHEN[t.key]?.g === g.key : !(TPL_GROUPS[a] ?? []).some((x) => x.key === TPL_WHEN[t.key]?.g)));
                if (!items.length) return null;
                return (
                  <div key={g.key || "other"} className="tpl-grp">
                    <h3><Icon n={g.icon} s={16} /> {g.title} <small>{items.length}</small></h3>
                    <ul className="tpl-list">{items.map((t) => {
              const changed = t.emoji !== t.def_emoji || t.subject !== t.def_subject || t.body !== t.def_body || t.button !== t.def_button || t.sms !== t.def_sms;
              const w = TPL_WHEN[t.key];
              return (
                <li key={t.key}>
                  <Link href={`/diaxeirisi/minimata/${t.key}`} className="tpl-row">
                    <span className="tpl-t"><b>{t.label}</b>{w && <span className={`tpl-when${w.timed ? " tm" : ""}`}><Icon n={w.timed ? "clock" : "bolt"} s={13} /> {w.when}</span>}<small>{t.about}</small><em>{t.emoji ? `${t.emoji} ` : ""}«{fill(t.subject, t.sample ?? {})}»</em></span>
                    <span className="tpl-b">
                      {t.email ? <span className="tpl-tag on">Email</span> : <span className="tpl-tag">Μόνο στην εφαρμογή</span>}
                      {t.sms && <span className="tpl-tag on">SMS</span>}
                      {changed && <span className="tpl-tag ch" title={t.updated_at ? `Αλλαγή ${fmtDate(t.updated_at.slice(0, 10))}` : undefined}>Αλλαγμένο</span>}
                    </span>
                  </Link>
                </li>
              );
            })}</ul>
                  </div>
                );
              });
            })()}
          </section>
        );
      })}
      <p className="meta">Τα email σύνδεσης (π.χ. νέος κωδικός) τα στέλνει το Supabase μέσω Brevo, με το ίδιο σχέδιο. Αλλάζουν από το Supabase → Authentication → Emails → Templates.</p>
    </>
  );
}
