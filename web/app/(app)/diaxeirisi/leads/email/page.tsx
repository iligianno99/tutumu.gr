import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import CopyLink from "@/components/CopyLink";
import { CRM_INBOX } from "@/lib/leads";
import { H } from "../Bits";
import { setupInbound } from "./actions";
import { INBOUND_DOMAIN, inboundHook } from "@/lib/inbound";
import "../../admin.css";

export const metadata: Metadata = { title: "Email στο CRM", robots: { index: false } };
const when = (s: string) => new Date(s).toLocaleString("el-GR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Athens" });

async function mxOk() {
  try {
    const r = await fetch(`https://dns.google/resolve?name=${INBOUND_DOMAIN}&type=MX`, { cache: "no-store" });
    const j = (await r.json()) as { Answer?: { data: string }[] };
    return (j.Answer ?? []).some((a) => /inbound[12]\.sendinblue\.com/i.test(a.data));
  } catch { return false; }
}

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const supabase = await createClient();
  const [mx, hook, { data: log }] = await Promise.all([mxOk(), inboundHook(), supabase.from("crm_inbound_log").select("id, at, sender, subject, matched, note").order("at", { ascending: false }).limit(30)]);
  const step = (ok: boolean, t: React.ReactNode) => <li className={ok ? "ok" : ""}><Icon n={ok ? "check" : "clock"} s={16} /> <span>{t}</span></li>;
  return (
    <div className="ld-d">
      <BackLink href="/diaxeirisi/leads" label="CRM" />
      <h1>Email στο CRM</h1>
      <p className="meta"><Link href="/diaxeirisi/leads/meta"><Icon n="instagram" s={14} /> Messenger & Instagram στο CRM</Link></p>
      <p className="lead">Ό,τι στέλνεις με <b>Bcc {CRM_INBOX}</b> ή προωθείς εκεί γράφεται μόνο του στο ιστορικό του lead με το ίδιο email. Το κουμπί Email στη σελίδα του lead βάζει το Bcc αυτόματα. Email που δεν ταιριάζουν με lead δεν αποθηκεύονται.</p>
      <Notice error={sp.error} info={sp.ok ? "Ενεργό: το Brevo στέλνει πλέον τα email στο CRM." : undefined} />
      <section className="panel">
        <H i="flag">Κατάσταση</H>
        <ol className="em-steps">
          {step(mx, <>DNS: εγγραφές MX του <b>{INBOUND_DOMAIN}</b> προς το Brevo {mx ? "· εντάξει" : "· δεν φαίνονται ακόμα (μπορεί να θέλει μερικές ώρες)"}</>)}
          {step(hook.ok, <>Σύνδεση Brevo → Tutumu {hook.ok ? "· ενεργή" : hook.error ? `· ${hook.error}` : "· όχι ακόμα"}</>)}
          {step((log ?? []).some((x) => x.matched > 0), <>Πρώτο email στο ιστορικό ενός lead</>)}
        </ol>
        {!hook.ok ? <form action={setupInbound}><Pending /><button className="btn" disabled={!mx}><Icon n="link" s={18} /> Ενεργοποίηση</button>{!mx ? <p className="meta">Το κουμπί ανοίγει μόλις φανούν οι εγγραφές DNS.</p> : null}</form> : null}
        <h3 className="ld-h3"><Icon n="mail" s={17} /> Διεύθυνση για Bcc και προώθηση</h3>
        <CopyLink url={CRM_INBOX} label="Διεύθυνση CRM" />
        <p className="meta">Απαντήσεις leads στο Zoho: κάνε Προώθηση στη διεύθυνση. Βρίσκουμε το lead από το email του μέσα στο μήνυμα.</p>
      </section>
      <section className="panel">
        <H i="history" n={log?.length ?? 0}>Τι έφτασε (90 μέρες)</H>
        {log?.length ? (
          <ul className="em-log">{log.map((x) => (
            <li key={x.id}><span className={x.matched ? "em-ok" : "em-no"}><Icon n={x.note ? "key" : x.matched ? "check" : "x"} s={14} /></span>
              <div><b>{x.subject || "(χωρίς θέμα)"}</b> <small className="meta">{when(x.at)} · {x.sender} · {x.note ? "επιβεβαίωση προώθησης" : x.matched ? `γράφτηκε σε ${x.matched} lead` : "δεν ταιριάζει με lead"}</small>
                {x.note ? <details><summary>Δες τον κωδικό</summary><pre className="em-note">{x.note}</pre></details> : null}</div></li>
          ))}</ul>
        ) : <p className="meta">Τίποτα ακόμα.</p>}
      </section>
    </div>
  );
}
