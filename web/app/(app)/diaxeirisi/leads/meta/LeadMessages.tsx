"use client";
import { useMemo, useRef, useState } from "react";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { dismissMeta, linkMeta } from "./actions";

export type InboxRow = { id: number; platform: string; name: string | null; username: string | null; preview: string | null; last_at: string };

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const when = (s: string) => new Date(s).toLocaleString("el-GR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Athens" });

// Lead page: always-visible button → window with the unmatched Instagram/Messenger senders, filtered as you type,
// each linked to this lead with one tap (later messages of that account go to the lead's history by themselves).
export default function LeadMessages({ lead, rows, linked }: { lead: string; rows: InboxRow[]; linked: string[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const t = fold(q.trim());
    return t ? rows.filter((r) => fold(`${r.name ?? ""} ${r.username ?? ""} ${r.preview ?? ""}`).includes(t)) : rows;
  }, [q, rows]);
  return (
    <>
      <button type="button" className={"lm-open" + (rows.length ? " on" : "")} onClick={() => ref.current?.showModal()}>
        <span className="lm-ic"><Icon n="chat" s={16} /></span>
        <span className="lm-t"><b>Μηνύματα χωρίς lead</b><small>{rows.length ? `${rows.length} από Instagram/Messenger: σύνδεσε όποιο είναι αυτή η επιχείρηση` : "Κανένα αυτή τη στιγμή"}</small></span>
        {rows.length ? <span className="lm-n">{rows.length}</span> : null}
        <Icon n="chevron" s={16} />
      </button>
      {linked.length ? <p className="meta lm-linked"><Icon n="link" s={13} /> Συνδεδεμένα: {linked.join(", ")}</p> : null}
      <dialog ref={ref} className="lm-dlg" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className="lm-in">
          <div className="lm-h"><b><Icon n="instagram" s={18} /> Μηνύματα χωρίς lead</b><button type="button" className="lm-x" aria-label="Κλείσιμο" onClick={() => ref.current?.close()}><Icon n="x" s={18} /></button></div>
          <p className="meta">Μηνύματα στο Instagram/Messenger του Tutumu από λογαριασμούς που δεν είναι σε lead. Διάλεξε όποιον είναι αυτή η επιχείρηση: το μήνυμα και όσα έρθουν μετά γράφονται στο ιστορικό της.</p>
          {rows.length ? <input className="lm-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ψάξε όνομα, @username ή κείμενο" autoFocus /> : null}
          {list.length ? (
            <ul className="lm-list">{list.map((x) => (
              <li key={x.id}>
                <span className={x.platform === "instagram" ? "em-ok mi-ig" : "em-ok mi-fb"}><Icon n={x.platform === "instagram" ? "instagram" : "facebook"} s={14} /></span>
                <div className="lm-b">
                  <b>{x.name || (x.username ? "@" + x.username : "Άγνωστος λογαριασμός")}</b>{x.username && x.name ? <span className="meta"> @{x.username}</span> : null}
                  <small className="meta"> · {when(x.last_at)}</small>
                  <p className="mi-prev">{x.preview}</p>
                  <div className="mi-acts">
                    <form action={linkMeta}><Pending /><input type="hidden" name="inbox" value={x.id} /><input type="hidden" name="lead" value={lead} /><input type="hidden" name="back" value="1" /><button className="btn ok sm"><Icon n="link" s={15} /> Σύνδεση με αυτό το lead</button></form>
                    <form action={dismissMeta}><Pending /><input type="hidden" name="inbox" value={x.id} /><input type="hidden" name="back" value={lead} /><button className="btn ghost sm">Δεν είναι lead</button></form>
                  </div>
                </div>
              </li>
            ))}</ul>
          ) : <p className="meta lm-empty">{rows.length ? "Δεν βρέθηκε μήνυμα με αυτό." : "Δεν υπάρχουν μηνύματα για σύνδεση. Τα μηνύματα των λογαριασμών που είναι ήδη σε lead γράφονται μόνα τους στο ιστορικό."}</p>}
        </div>
      </dialog>
    </>
  );
}
