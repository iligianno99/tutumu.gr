import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { sendUserMessage, sendUserSms } from "../actions";
import { type AdminUser as U, ROLE_L, MSG_LINKS } from "@/lib/adminUsers";
import MailQuota from "@/components/MailQuota";
import { getGarage } from "@/lib/garage";
import { DUE_ICON, dueLabel, dueState, dueText, fmtDate, kmFmt, level } from "@/lib/cars";
import CarArt from "@/components/CarArt";
import Icon from "@/components/Icon";
import "../../../garage.css";
import "../../../epixeirisi/biz.css";
import "../../admin.css";

export const metadata: Metadata = { title: "Χρήστης", robots: { index: false } };

type M = { id: string; subject: string; body: string; link: string; inapp: boolean; email: boolean; email_to: string | null; email_status: string | null; email_error: string | null; created_at: string };

const OKS: Record<string, string> = {
  sms: "Το SMS στάλθηκε.", inapp: "Η ειδοποίηση στάλθηκε.", email: "Το email στάλθηκε.", both: "Στάλθηκαν η ειδοποίηση και το email." };
const when = (s: string | null) => (s ? new Date(s).toLocaleString("el-GR", { timeZone: "Europe/Athens", day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireRole("admin");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: users }, { data: msgs }] = await Promise.all([
    supabase.rpc("admin_users"),
    supabase.from("admin_messages").select("id, subject, body, link, inapp, email, email_to, email_status, email_error, created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  const u = ((users ?? []) as U[]).find((x) => x.id === id);
  if (!u) notFound();
  const links = MSG_LINKS[u.role] ?? MSG_LINKS[""];
  const garage = u.cars > 0 ? await getGarage(u.id) : [];

  return (
    <>
      <BackLink href="/diaxeirisi/xristes" label="Χρήστες" />
      <h1>{u.name || "Χωρίς όνομα"}</h1>
      <Notice error={sp.error} info={sp.ok ? OKS[sp.ok] : undefined} />

      <section className="panel">
        <div className="adm-u-h"><span className={`adm-role r-${u.role}`}>{ROLE_L[u.role] ?? u.role}</span>{u.test ? <span className="adm-role">δοκιμή</span> : null}</div>
        <div className="meta adm-u-c">{u.email ? <a href={`mailto:${u.email}`}>{u.email}</a> : null}{u.phone ? <a href={`tel:${u.phone}`}>{u.phone}</a> : null}</div>
        {u.business ? <p>{u.business_slug && u.business_status === "active" ? <Link href={`/epixeiriseis/${u.business_slug}`}>{u.business}</Link> : u.business}</p> : null}
        <div className="crm-nums">
          {u.role !== "business" ? <><span><b>{u.cars}</b> αυτοκ.</span><span><b>{u.jobs}</b> εργασίες</span></> : null}
          <span><b>{u.bookings}</b> ραντεβού</span><span><b>{u.logins}</b> συνδέσεις</span>
        </div>
        <p className="meta">Εγγραφή {when(u.created_at)} · Τελευταία σύνδεση {when(u.last_sign_in_at)}</p>
        {u.role === "owner" ? <p className="meta">ΚΤΕΟ {u.has_kteo ? "✓" : "✗"} · Ασφάλεια {u.has_insurance ? "✓" : "✗"} · {u.dues} ημερομηνίες · Προφίλ αυτοκινήτου {u.onboarding}%{u.news_opt_out ? " · 🔕 χωρίς ενημερωτικά" : ""}</p> : null}
      </section>

      {garage.length > 0 && (
        <section className="panel" id="aftokinita">
          <h2>Αυτοκίνητα ({garage.length})</h2>
          <ul className="adm-cars">
            {garage.map(({ car, dues, cover, score }) => {
              const soon = [...dues].sort((a, b) => a.due_on.localeCompare(b.due_on)).slice(0, 4);
              return (
                <li key={car.id}>
                  <Link href={`/diaxeirisi/xristes/${u.id}/${car.id}`} className="adm-car">
                    <span className="adm-car-pic">
                      {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
                      {cover ? <img src={cover.url} alt="" /> : <CarArt color={car.color} />}
                    </span>
                    <span className="adm-car-t">
                      <b>{car.brand} {car.model}</b>
                      <span className="plate-s"><i>GR</i>{car.plate}</span>
                      <small className="meta">{[car.year, car.km ? kmFmt(car.km) : null, car.fuel, `${score}/100 · ${level(score).name}`].filter(Boolean).join(" · ")}</small>
                    </span>
                    <Icon n="chevron" s={18} />
                  </Link>
                  {soon.length ? (
                    <ul className="adm-dues">{soon.map((d) => (
                      <li key={d.kind} className={`st-${dueState(d.due_on)}`}><Icon n={DUE_ICON[d.kind]} s={15} /> {dueLabel(d.kind)}: {fmtDate(d.due_on)} <em>{dueText(d.due_on)}</em></li>
                    ))}</ul>
                  ) : <p className="meta">Χωρίς ημερομηνίες.</p>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="panel" id="minima">
        <h2>Νέο μήνυμα</h2>
        <form action={sendUserMessage} className="um-form"><Pending /><input type="hidden" name="id" value={u.id} />
          <fieldset className="um-ch">
            <legend>Αποστολή ως</legend>
            <label className="chip"><input type="checkbox" name="inapp" defaultChecked /> Ειδοποίηση στην εφαρμογή</label>
            <label className="chip"><input type="checkbox" name="email" defaultChecked={!!u.email} disabled={!u.email} /> Email{u.email ? "" : " (δεν έχει)"}</label>
          </fieldset>
          <label htmlFor="subject">Θέμα</label>
          <input id="subject" name="subject" required maxLength={200} placeholder="π.χ. Καλωσόρισες στο Tutumu" />
          <label htmlFor="mbody">Μήνυμα</label>
          <textarea id="mbody" name="body" required rows={6} maxLength={4000} placeholder={"Γράψε το μήνυμα. Αφήνε κενή γραμμή για νέα παράγραφο.\nΤο «👋 Γεια " + ((u.name || "").split(" ")[0] || "…") + "» μπαίνει αυτόματα στο email."} />
          <label htmlFor="link">Σύνδεσμος στο μήνυμα</label>
          <select id="link" name="link">{links.map(([v, l]) => <option key={v} value={v}>{l}{v ? ` (${v})` : ""}</option>)}</select>
          <p className="meta">Η ειδοποίηση ανοίγει αυτή τη σελίδα· το email έχει κουμπί «Άνοιξε το Tutumu».</p>
          {u.news_opt_out ? <p className="meta">🔕 Έχει ζητήσει να μη λαμβάνει ενημερωτικά email. Στείλε email μόνο για κάτι που αφορά τον λογαριασμό του.</p> : null}
          <button className="btn" style={{ marginTop: 12 }}>Αποστολή</button>
        </form>
        <div style={{ marginTop: 16 }}><MailQuota need={1} /></div>
      </section>

      <section className="panel" id="sms">
        <h2>SMS</h2>
        <form action={sendUserSms} className="um-form"><Pending /><input type="hidden" name="id" value={u.id} />
          <label htmlFor="smsb">Κείμενο SMS</label>
          <textarea id="smsb" name="sms" required rows={3} minLength={5} maxLength={300} placeholder={"👋 Γεια " + ((u.name || "").split(" ")[0] || "…") + "! …"} />
          <label htmlFor="slink">Σύνδεσμος</label>
          <select id="slink" name="link">{links.map(([v, l]) => <option key={v} value={v || "/"}>{l}{v ? ` (${v})` : ""}</option>)}</select>
          <p className="meta">Φεύγει αμέσως από τον αποστολέα «Tutumu», με σύντομο link tutumu.gr/s/… στο τέλος. Έως 300 χαρακτήρες (κάθε 160 περίπου μετράνε ως ένα SMS). Δεν στέλνεται σε όσους έχουν κλείσει τα SMS ή δεν έχουν ελληνικό κινητό. Μόνο για κάτι που αφορά τον χρήστη, όχι διαφήμιση.</p>
          <button className="btn" style={{ marginTop: 12 }}>Αποστολή SMS</button>
        </form>
      </section>

      <section className="panel">
        <h2>Ιστορικό μηνυμάτων</h2>
        {msgs?.length ? (
          <ul className="ld-tl">
            {(msgs as M[]).map((m) => (
              <li key={m.id}>
                <b>{m.subject}</b> <span className="meta">· {when(m.created_at)}</span>
                <div className="um-st">
                  {m.inapp ? <span className="adm-role">ειδοποίηση</span> : null}
                  {m.email ? <span className={`adm-role um-${m.email_status}`}>{m.email_status === "sent" ? "email ✓" : m.email_status === "failed" ? "email απέτυχε" : "email σε αναμονή"}</span> : null}
                </div>
                <p>{m.body}</p>
                {m.email_status === "failed" && m.email_error ? <p className="meta">{m.email_error}</p> : null}
              </li>
            ))}
          </ul>
        ) : <p className="meta">Δεν έχει σταλεί κανένα μήνυμα ακόμα.</p>}
      </section>
    </>
  );
}
