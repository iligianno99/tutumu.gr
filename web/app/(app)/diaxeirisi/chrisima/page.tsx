import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import SourceIcon from "@/components/SourceIcon";
import { GUIDES, athensToday, coverOf, type Guide } from "@/lib/guides";
import { channelLabel } from "@/lib/channels";
import { fmtDate } from "@/lib/cars";
import { addDays } from "@/lib/bookings";
import { Kpi } from "../growth";
import "../../garage.css";
import "../../epixeirisi/biz.css";
import "../admin.css";

export const metadata: Metadata = { title: "Χρήσιμα · Διαχείριση" };

/** «Στείλε στους οδηγούς»: the bulk message form prefilled for drivers (owner 01/01/2027: email per new guide, sent by the admin). */
const sendLink = (g: { slug: string; title: string; desc: string }) => `/diaxeirisi/xristes/mazika?${new URLSearchParams({ rolos: "owner", thema: `Νέο στα Χρήσιμα: ${g.title}`,
  keimeno: `${g.desc}\n\nΤο διαβάζεις σε λίγα λεπτά στο Tutumu.`, syndesmos: `/chrisima/${g.slug}?utm_source=email&utm_medium=email&utm_campaign=guide-${g.slug}` })}`;

type Row = { path: string; views: number; visitors: number; landings: number; signups: number; channels: Record<string, number> };
const PRESETS: [string, string][] = [["7", "7 ημέρες"], ["", "30 ημέρες"], ["90", "90 ημέρες"], ["all", "Όλα"]];
const DAYS = ["Κυριακή", "Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο"];
const dayName = (d: string) => DAYS[new Date(`${d}T12:00:00`).getDay()];
const daysTo = (d: string, now: string) => Math.round((Date.parse(`${d}T12:00:00`) - Date.parse(`${now}T12:00:00`)) / 86_400_000);

// Admin view of the public guides («Χρήσιμα»): what is live and how it does (admin_guide_stats, staff visits left out),
// and what is scheduled (GUIDES with a later `published` date, shown on the site from that day at 00:00 Athens time).
export default async function Page({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const preset = PRESETS.some(([k]) => k === sp.p) ? sp.p ?? "" : "";
  const now = athensToday();
  const from = preset === "all" ? "2020-01-01" : addDays(now, -(Number(preset || 30) - 1));
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_guide_stats", { p_from: from, p_to: now });
  const stats = new Map(((data ?? []) as Row[]).map((r) => [r.path.replace("/chrisima/", ""), r]));
  const st = (g: Guide) => stats.get(g.slug);

  const live = GUIDES.filter((g) => g.published <= now).sort((a, b) => (st(b)?.views ?? 0) - (st(a)?.views ?? 0) || b.published.localeCompare(a.published));
  const sched = GUIDES.filter((g) => g.published > now).sort((a, b) => a.published.localeCompare(b.published));
  const sum = (k: "views" | "visitors" | "landings" | "signups") => live.reduce((n, g) => n + (st(g)?.[k] ?? 0), 0);
  const period = PRESETS.find(([k]) => k === preset)![1];

  return (
    <>
      <h1>Χρήσιμα</h1>
      <div className="adm-range">
        <div className="chips crm-chips" role="group" aria-label="Περίοδος">
          {PRESETS.map(([k, l]) => <Link key={k} href={k ? `/diaxeirisi/chrisima?p=${k}` : "/diaxeirisi/chrisima"} className={`chip${preset === k ? " on" : ""}`}>{l}</Link>)}
        </div>
      </div>
      <p className="meta">Στατιστικά για {period.toLowerCase()}, χωρίς τις επισκέψεις της ομάδας. «Είσοδοι» είναι οι επισκέψεις που ξεκίνησαν από το άρθρο. Τα προγραμματισμένα εμφανίζονται στο site αυτόματα τα μεσάνυχτα της ημέρας τους.</p>

      <div className="kp-wrap"><div className="kp gda-kp">
        <Kpi icon="book" tone="s" label="Δημοσιευμένα" value={live.length} sub={sched.length ? `${sched.length} προγραμματισμένα` : "κανένα προγραμματισμένο"} />
        <Kpi icon="eye" tone="v" label="Προβολές" value={sum("views")} sub={`${sum("visitors")} επισκέπτες`} />
        <Kpi icon="globe" tone="pv" label="Είσοδοι από άρθρα" value={sum("landings")} sub="ξεκίνησαν την επίσκεψη εκεί" />
        <Kpi icon="users" tone="b" label="Εγγραφές" value={sum("signups")} sub="με πρώτη σελίδα ένα άρθρο" />
      </div></div>

      {sched.length ? (
        <section className="panel">
          <h2><Icon n="clock" s={18} /> Προγραμματισμένα</h2>
          <ul className="gda-list">
            {sched.map((g) => {
              const n = daysTo(g.published, now);
              return (
                <li key={g.slug} className="gda-row">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={coverOf(g)} alt="" width={96} height={50}  />
                  <div className="gda-t">
                    <Link href={`/chrisima/${g.slug}`}>{g.title}</Link>
                    <small>{g.category} · {dayName(g.published)} {fmtDate(g.published)} · <b>{n === 1 ? "αύριο" : `σε ${n} μέρες`}</b></small>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="panel">
        <h2><Icon n="chart" s={18} /> Δημοσιευμένα</h2>
        <ul className="gda-list">
          {live.map((g) => {
            const s = st(g);
            const ch = Object.entries(s?.channels ?? {}).sort((a, b) => b[1] - a[1]);
            return (
              <li key={g.slug} className="gda-row">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverOf(g)} alt="" width={96} height={50}  />
                <div className="gda-t">
                  <Link href={`/chrisima/${g.slug}`}>{g.title}</Link>
                  <small>{g.category} · δημοσιεύτηκε {dayName(g.published)} {fmtDate(g.published)}{g.updated > g.published ? ` · ενημέρωση ${fmtDate(g.updated)}` : ""}</small>
                  <Link className="gda-send" href={sendLink(g)}><Icon n="mail" s={14} /> Στείλε στους οδηγούς</Link>
                  {ch.length ? <span className="gda-ch">{ch.map(([k, n]) => <span key={k} title={channelLabel(k)}><SourceIcon channel={k} s={14} /> {channelLabel(k)} {n}</span>)}</span> : null}
                </div>
                <dl className="gda-n">
                  <div><dt>Προβολές</dt><dd>{s?.views ?? 0}</dd></div>
                  <div><dt>Επισκέπτες</dt><dd>{s?.visitors ?? 0}</dd></div>
                  <div><dt>Είσοδοι</dt><dd>{s?.landings ?? 0}</dd></div>
                  <div><dt>Εγγραφές</dt><dd>{s?.signups ?? 0}</dd></div>
                </dl>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
