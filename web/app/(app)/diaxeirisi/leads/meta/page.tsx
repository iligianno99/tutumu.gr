import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import CopyLink from "@/components/CopyLink";
import { INBOUND_BASE } from "@/lib/inbound";
import { H } from "../Bits";
import { dismissMeta } from "./actions";
import LeadFinder from "./LeadFinder";
import "../../admin.css";

export const metadata: Metadata = { title: "Μηνύματα Instagram & Messenger", robots: { index: false } };
const when = (s: string) => new Date(s).toLocaleString("el-GR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Athens" });

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: setup }, { data: status }, { data: inbox }] = await Promise.all([
    supabase.rpc("meta_setup"),
    supabase.from("meta_status").select("last_at, last_ok").maybeSingle(),
    supabase.from("meta_inbox").select("id, platform, name, username, preview, n, last_at").order("last_at", { ascending: false }),
  ]);
  const s = (setup ?? {}) as { verify_token?: string; has_secret?: boolean; has_ig_secret?: boolean };
  const step = (ok: boolean, t: React.ReactNode) => <li className={ok ? "ok" : ""}><Icon n={ok ? "check" : "clock"} s={16} /> <span>{t}</span></li>;
  const token = !!process.env.META_PAGE_TOKEN;
  return (
    <div className="ld-d">
      <BackLink href="/diaxeirisi/leads" label="CRM" />
      <h1>Μηνύματα Instagram & Messenger</h1>
      <p className="lead">Μηνύματα στο Instagram/Messenger του Tutumu από λογαριασμούς που δεν είναι ακόμα σε lead. Σύνδεσε τον καθένα μία φορά με το lead του (εδώ ή από τη σελίδα του lead) και μετά γράφονται μόνα τους στο ιστορικό. Αν το username ταιριάζει με το Instagram ενός lead, συνδέεται αυτόματα.</p>
      <Notice error={sp.error} info={sp.ok ? "Συνδέθηκε με το lead." : undefined} />
      <section className="panel">
        <H i="user" n={inbox?.length ?? 0}>Χρειάζεται αντιστοίχιση</H>
        {inbox?.length ? (
          <ul className="em-log">{inbox.map((x) => (
            <li key={x.id}><span className={x.platform === "instagram" ? "em-ok mi-ig" : "em-ok mi-fb"}><Icon n={x.platform === "instagram" ? "instagram" : "facebook"} s={14} /></span>
              <div style={{ flex: 1 }}>
                <b>{x.name || (x.username ? "@" + x.username : "Άγνωστος λογαριασμός")}</b>{x.username && x.name ? <span className="meta"> @{x.username}</span> : null}
                <small className="meta"> · {when(x.last_at)} · {x.n} μηνύματα</small>
                <p className="mi-prev">{x.preview}</p>
                <LeadFinder inbox={x.id} initial={x.username ?? ""} />
                <div className="mi-acts">
                  <Link className="btn sm" href={`/diaxeirisi/leads/neo?meta=${x.id}`}><Icon n="plus" s={15} /> Νέο lead από αυτό</Link>
                  <form action={dismissMeta}><Pending /><input type="hidden" name="inbox" value={x.id} /><button className="btn ghost sm">Δεν είναι lead, αγνόησέ το</button></form>
                </div>
              </div></li>
          ))}</ul>
        ) : <p className="meta">Τίποτα για αντιστοίχιση.</p>}
      </section>
      <details className="panel mt-det">
        <summary><H i="wrench">Τεχνικές ρυθμίσεις</H><span className="mt-chev"><Icon n="chevron" s={18} /></span></summary>
        <ol className="em-steps">
          {step(!!s.has_secret, <>App secret στο Supabase Vault (<code>meta_app_secret</code>)</>)}
          {step(!!s.has_ig_secret, <>Instagram app secret στο Supabase Vault (<code>meta_ig_app_secret</code>, από «API setup with Instagram login»: υπογράφει τα μηνύματα του Instagram)</>)}
          {step(token, <>Token σελίδας στο Vercel (<code>META_PAGE_TOKEN</code>) για ονόματα και usernames</>)}
          {step(!!status?.last_ok, status?.last_at ? <>Τελευταίο μήνυμα από το Meta: {when(status.last_at)}{status.last_ok ? "" : " · λάθος υπογραφή (έλεγξε το app secret)"}</> : <>Πρώτο μήνυμα από το Meta</>)}
        </ol>
        <h3 className="ld-h3"><Icon n="link" s={17} /> Για το Meta → Webhooks</h3>
        <CopyLink url={`${INBOUND_BASE}/api/meta`} label="Callback URL" />
        {s.verify_token ? <CopyLink url={s.verify_token} label="Verify token" /> : null}
        <p className="meta">Callback URL και Verify token, και για Page και για Instagram. Πεδία: <b>messages</b> και <b>message_echoes</b>.</p>
      </details>
    </div>
  );
}
