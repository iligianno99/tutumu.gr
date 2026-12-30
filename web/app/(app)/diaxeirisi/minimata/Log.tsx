import Link from "next/link";
import type { Tpl } from "@/lib/emailTemplates";

// «Αποστολές»: what went out recently and what the daily jobs will send next (admin_notification_log, migration 63).
type Sent = {
  at: string; tpl: string; emoji: string; subject: string; user_id: string | null; name: string; role: string; test: boolean;
  email: boolean; status: "sent" | "queued" | "inapp" | "not_sent"; sent_at: string | null; read_at: string | null; clicked_at: string | null;
};
type Next = { at: string; tpl: string; user_id: string | null; name: string; test: boolean; what: string; why: string; link: string };
export type LogData = { recent: Sent[]; upcoming: Next[]; days: number; ahead: number };
// SMS side (migration 124): mode, each user's mobile/opt-out, and the SMS of the period to match sent notifications.
export type SmsInfo = { mode: string; people: Record<string, { mobile: boolean; off: boolean }>; log: { user_id: string | null; tpl: string; created_at: string; status: string; clicked_at: string | null }[] };
const SMS_ST: Record<string, [string, string]> = {
  queued: ["SMS σε αναμονή", "ch"], sending: ["SMS στέλνεται", "ch"], sent: ["SMS στάλθηκε", "on"], no_credits: ["SMS: χωρίς credits", "no"], failed: ["SMS απέτυχε", "no"], skipped: ["SMS δεν στάλθηκε", ""],
};

const TZ = "Europe/Athens";
const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
const time = (iso: string) => new Intl.DateTimeFormat("el-GR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
function dayTitle(key: string, today: string) {
  const diff = Math.round((Date.parse(key) - Date.parse(today)) / 864e5);
  const [y, m, d] = key.split("-");
  const wd = new Intl.DateTimeFormat("el-GR", { weekday: "long", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));
  const rel = diff === 0 ? "Σήμερα" : diff === 1 ? "Αύριο" : diff === -1 ? "Χθες" : wd[0].toUpperCase() + wd.slice(1);
  return `${rel} · ${d}/${m}${y === today.slice(0, 4) ? "" : `/${y}`}`;
}
function byDay<T extends { at: string }>(rows: T[]) {
  const m = new Map<string, T[]>();
  for (const r of rows) { const k = dayKey(r.at); m.set(k, [...(m.get(k) ?? []), r]); }
  return [...m.entries()];
}

const EXTRA: Record<string, [string, string]> = {
  admin_message: ["Μήνυμα διαχειριστή", "✉️"],
  "": ["Άλλη ειδοποίηση", "🔔"],
};
const STATUS: Record<Sent["status"], [string, string]> = {
  sent: ["Email στάλθηκε", "on"], queued: ["Email σε αναμονή", "ch"], inapp: ["Μόνο στην εφαρμογή", ""], not_sent: ["Email δεν στάλθηκε", "no"],
};

function Who({ id, name, test }: { id: string | null; name: string; test: boolean }) {
  const n = name?.trim() || "Χωρίς όνομα";
  return <>{id ? <Link href={`/diaxeirisi/xristes/${id}`}>{n}</Link> : n}{test && <span className="tpl-tag">Δοκιμαστικός</span>}</>;
}

export default function Log({ data, tpls, sms }: { data: LogData; tpls: Tpl[]; sms: SmsInfo }) {
  const today = dayKey(new Date().toISOString());
  const info = (k: string): [string, string] => {
    const t = tpls.find((x) => x.key === k);
    return t ? [t.label, t.emoji] : EXTRA[k] ?? [k, "🔔"];
  };
  const sentToday = data.recent.filter((r) => dayKey(r.at) === today).length;
  const real = data.upcoming.filter((u) => !u.test);
  // What each upcoming row will use: app notification (accounts), email (template on), SMS (template text, mode «all»,
  // a mobile and not closed; due reminders only 7 days before or after, one a day per person, from 09:00).
  const dueDay = new Set<string>();
  const channels = (u: Next) => {
    const t = tpls.find((x) => x.key === u.tpl);
    const out: [string, string][] = [];
    if (u.user_id) out.push(["Εφαρμογή", ""]);
    if (t?.email) out.push(["Email", ""]);
    if (t?.sms && sms.mode === "all" && !u.test) {
      if (!u.user_id) out.push(["SMS αν έχει κινητό", "ch"]);
      else {
        const p = sms.people[u.user_id];
        if (p?.off) out.push(["Χωρίς SMS (τα έκλεισε)", "no"]);
        else if (!p?.mobile) out.push(["Χωρίς SMS (δεν έχει κινητό)", ""]);
        else if (u.tpl === "due_reminder") {
          const k = `${u.user_id}|${dayKey(u.at)}`;
          if (/30 μέρες/.test(u.why)) out.push(["Χωρίς SMS (30 μέρες πριν)", ""]);
          else if (dueDay.has(k)) out.push(["Χωρίς SMS (1 τη μέρα)", ""]);
          else { dueDay.add(k); out.push([time(u.at) < "09:00" ? "SMS στις 09:00" : "SMS", "on"]); }
        } else out.push(["SMS", "on"]);
      }
    }
    return out;
  };
  const smsOf = (r: Sent) => r.user_id ? sms.log.find((l) => l.user_id === r.user_id && l.tpl === r.tpl && Math.abs(Date.parse(l.created_at) - Date.parse(r.at)) < 120e3) : undefined;
  return (
    <>
      <div className="nl-kpis">
        <div className="nl-k"><b>{sentToday}</b><span>σήμερα</span></div>
        <div className="nl-k"><b>{data.recent.length}{data.recent.length >= 300 ? "+" : ""}</b><span>τις τελευταίες {data.days} μέρες</span></div>
        <div className="nl-k"><b>{real.length}</b><span>θα σταλούν τις επόμενες {data.ahead} μέρες</span></div>
      </div>

      <section>
        <h2 style={{ marginBottom: 2 }}>Θα σταλούν</h2>
        <p className="meta" style={{ marginTop: 0 }}>Από τις καθημερινές αυτόματες αποστολές, με τα σημερινά δεδομένα: υπενθυμίσεις λήξεων (κάθε πρωί), οδηγοί χωρίς αυτοκίνητο (πρωί) και ραντεβού της επόμενης μέρας (απόγευμα). Αν ο οδηγός αλλάξει ημερομηνία, προσθέσει αυτοκίνητο ή ακυρωθεί το ραντεβού, η αποστολή αλλάζει ή δεν γίνεται. Το «Service λόγω χιλιομέτρων» δεν προβλέπεται: φεύγει όταν ο οδηγός γράψει χιλιόμετρα κοντά στο επόμενο service. Τα μηνύματα από ενέργειες (ραντεβού, κριτικές, εγγραφές) φεύγουν τη στιγμή που γίνονται.</p>
        {data.upcoming.length ? byDay(data.upcoming).map(([k, rows]) => (
          <div key={k} className="nl-day">
            <h3>{dayTitle(k, today)} <small>{rows.length}</small></h3>
            <ul className="nl-list">{rows.map((u, i) => {
              const [label, emoji] = info(u.tpl);
              return (
                <li key={i} className="nl-row">
                  <span className="nl-tm">{time(u.at)}</span>
                  <span className="nl-b">
                    <b>{emoji} {label}</b>
                    <span><Who id={u.user_id} name={u.name} test={u.test} /> · {u.what}</span>
                    <small>{u.why}</small>
                    <span className="nl-tags">{channels(u).map(([l, c]) => <span key={l} className={`tpl-tag ${c}`}>{l}</span>)}</span>
                  </span>
                </li>
              );
            })}</ul>
          </div>
        )) : <p className="meta">Τίποτα προγραμματισμένο τις επόμενες {data.ahead} μέρες.</p>}
      </section>

      <section>
        <h2 style={{ marginBottom: 2 }}>Στάλθηκαν</h2>
        <p className="meta" style={{ marginTop: 0 }}>Όλες οι ειδοποιήσεις και τα email των τελευταίων {data.days} ημερών, με το αν διαβάστηκαν ή πάτησε το κουμπί.{" "}
          {data.days === 7 ? <Link href="/diaxeirisi/minimata?v=apostoles&d=30">Δες 30 μέρες</Link> : <Link href="/diaxeirisi/minimata?v=apostoles">Δες 7 μέρες</Link>}</p>
        {data.recent.length ? byDay(data.recent).map(([k, rows]) => (
          <div key={k} className="nl-day">
            <h3>{dayTitle(k, today)} <small>{rows.length}</small></h3>
            <ul className="nl-list">{rows.map((r, i) => {
              const [label, emoji] = info(r.tpl);
              const [st, cls] = STATUS[r.status];
              const s = smsOf(r), [sl, sc] = s ? SMS_ST[s.status] ?? [s.status, ""] : ["", ""];
              return (
                <li key={i} className="nl-row">
                  <span className="nl-tm">{time(r.at)}</span>
                  <span className="nl-b">
                    <b>{r.emoji || emoji} {label}</b>
                    <span><Who id={r.user_id} name={r.name} test={r.test} /> · {r.subject}</span>
                    <span className="nl-tags">
                      <span className={`tpl-tag ${cls}`}>{st}{r.status === "sent" && r.sent_at ? ` ${time(r.sent_at)}` : ""}</span>
                      {s && <span className={`tpl-tag ${sc}`}>{sl}</span>}
                      {s?.clicked_at && <span className="tpl-tag on">Πάτησε το SMS</span>}
                      {r.read_at && <span className="tpl-tag">Διαβάστηκε</span>}
                      {r.clicked_at && <span className="tpl-tag on">{r.tpl === "invite" ? "Έκανε εγγραφή" : "Πάτησε το κουμπί"}</span>}
                    </span>
                  </span>
                </li>
              );
            })}</ul>
          </div>
        )) : <p className="meta">Καμία αποστολή τις τελευταίες {data.days} μέρες.</p>}
      </section>
    </>
  );
}
