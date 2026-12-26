"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Icon from "@/components/Icon";
import { moveStage } from "./actions";
import { StageBadge } from "./Bits";
import HeatPick from "./HeatPick";

export type BoardCard = { id: string; name: string; type: string; area: string; comp: string; next: string; nextTone: string; days: number; ageTone: string; noNext: boolean; stage: string; phone: string; heat: string; contact: string; seen: string };
type Col = { k: string; l: string; max: number };

// Pipeline board: one column per stage. Drag a card to another column (desktop) or tap → (phone).
// «Πελάτης» needs the plan and amount, so dropping there opens the lead's form instead.
export default function LeadBoard({ cols, cards }: { cols: Col[]; cards: BoardCard[] }) {
  const router = useRouter();
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [over, setOver] = useState("");
  const [tip, setTip] = useState(""); // the card whose next step is shown
  const [, start] = useTransition();
  const stageOf = (c: BoardCard) => moved[c.id] ?? c.stage;

  function move(id: string, stage: string) {
    if (stage === "paying") return router.push(`/diaxeirisi/leads/${id}?plironei=1#stage-pay`);
    setMoved((m) => ({ ...m, [id]: stage }));
    start(async () => {
      const ok = await moveStage(id, stage);
      if (!ok) setMoved((m) => { const n = { ...m }; delete n[id]; return n; });
      router.refresh();
    });
  }

  return (
    <div className="lb" role="list">
      {cols.map((col, ci) => {
        const list = cards.filter((c) => stageOf(c) === col.k);
        const next = cols[ci + 1];
        return (
          <section key={col.k} role="listitem" aria-label={col.l} className={`lb-col${over === col.k ? " over" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setOver(col.k); }} onDragLeave={() => setOver("")}
            onDrop={(e) => { e.preventDefault(); setOver(""); const id = e.dataTransfer.getData("text/plain"); const c = cards.find((x) => x.id === id); if (c && stageOf(c) !== col.k) move(id, col.k); }}>
            <h3><StageBadge k={col.k} /> <small>{list.length}</small></h3>
            {list.map((c) => (
              <article key={c.id} className={`lb-card hc-${c.heat ?? "normal"}${c.noNext ? " nonext" : ""}`} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)}>
                <span className="lb-heat"><HeatPick id={c.id} k={c.heat} compact iconOnly /></span>
                <Link href={`/diaxeirisi/leads/${c.id}`} className="lb-name"><b>{c.name}</b></Link>
                {c.type || c.area || c.contact ? <span className="ld-facts">{c.contact ? <span className="ld-fact"><Icon n="user" s={13} />{c.contact}</span> : null}{c.type ? <span className="ld-fact"><Icon n="store" s={13} />{c.type}</span> : null}{c.area ? <span className="ld-fact"><Icon n="pin" s={13} />{c.area}</span> : null}</span> : null}
                {c.comp ? <span className="lb-tags"><span className="ld-comp"><Icon n="store" s={13} /> Σε: {c.comp}</span></span> : null}
                {c.phone ? <a className="lb-tel" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}><Icon n="phone" s={13} /> {c.phone}</a> : null}
                {c.seen ? <span className={`lb-seen${c.seen === "Δεν μπήκε ποτέ" ? " never" : ""}`}><Icon n="user" s={13} /> {c.seen}</span> : null}
                {tip === c.id ? (c.noNext ? <span className="ld-nonext"><Icon n="alert" s={13} /> Χωρίς επόμενο βήμα</span> : <span className={`ld-next${c.nextTone ? ` ${c.nextTone}` : ""}`}><Icon n="cal" s={13} /> {c.next}</span>) : null}
                <div className="lb-f">
                  <span className={`ld-age${c.ageTone ? ` ${c.ageTone}` : ""}`}><Icon n="clock" s={13} /> {c.days === 0 ? "σήμερα εδώ" : `${c.days} ${c.days === 1 ? "μέρα" : "μέρες"} εδώ`}</span>
                  {c.noNext || c.next ? <button type="button" className={`lb-tip${c.noNext ? " late" : c.nextTone ? ` ${c.nextTone}` : ""}${tip === c.id ? " on" : ""}`} onClick={() => setTip(tip === c.id ? "" : c.id)} aria-expanded={tip === c.id} title="Επόμενο βήμα" aria-label="Επόμενο βήμα"><Icon n="flag" s={14} /></button> : null}
                  {next ? <button type="button" className="lb-mv" onClick={() => move(c.id, next.k)} aria-label={`Μετακίνηση σε ${next.l}`}>{next.l} <Icon n="arrow" s={14} /></button> : null}
                </div>
              </article>
            ))}
            {!list.length ? <p className="lb-empty"><Icon n="kanban" s={20} /><br />Σύρε εδώ</p> : null}
          </section>
        );
      })}
    </div>
  );
}
