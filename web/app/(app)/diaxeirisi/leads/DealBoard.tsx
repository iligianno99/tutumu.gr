"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Icon, { type IconName } from "@/components/Icon";
import { moveDeal } from "./dealActions";

export type DealCard = {
  id: string; lead: string; leadId: string; name: string; amount: string; due: string; dueTone: string;
  next: string; nextTone: string; days: number; stage: string; health: string; healthL: string; phone: string;
};
type Col = { k: string; l: string; icon: IconName };

// Renewal / Upselling board: drag a card (desktop) or tap → (phone). «Χάθηκε» is set on the lead page (needs a reason).
export default function DealBoard({ cols, cards }: { cols: Col[]; cards: DealCard[] }) {
  const router = useRouter();
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [over, setOver] = useState("");
  const [, start] = useTransition();
  const stageOf = (c: DealCard) => moved[c.id] ?? c.stage;

  function move(id: string, stage: string) {
    setMoved((m) => ({ ...m, [id]: stage }));
    start(async () => {
      const ok = await moveDeal(id, stage);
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
            <h3><span className={`ld-st d-${col.k}`}><Icon n={col.icon} s={13} /> {col.l}</span> <small>{list.length}</small></h3>
            {list.map((c) => (
              <article key={c.id} className="lb-card" draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)}>
                <Link href={`/diaxeirisi/leads/${c.leadId}?deal=${c.id}#deals`}><b>{c.lead}</b></Link>
                <span className="ld-facts"><span className="ld-fact"><Icon n="tag" s={13} />{c.name}</span>{c.amount ? <span className="ld-fact"><Icon n="euro" s={13} />{c.amount}</span> : null}</span>
                <span className="lb-tags">
                  {c.health ? <span className={`hl-b ${c.health}`}><Icon n="gauge" s={13} /> {c.healthL}</span> : null}
                  {c.due ? <span className={`ld-next${c.dueTone ? ` ${c.dueTone}` : ""}`}><Icon n="flag" s={13} /> {c.due}</span> : null}
                </span>
                {c.phone ? <a className="lb-tel" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}><Icon n="phone" s={13} /> {c.phone}</a> : null}
                {c.next ? <span className={`ld-next${c.nextTone ? ` ${c.nextTone}` : ""}`}><Icon n="cal" s={13} /> {c.next}</span> : <span className="ld-nonext"><Icon n="alert" s={13} /> Χωρίς επόμενο βήμα</span>}
                <div className="lb-f">
                  <span className="ld-age"><Icon n="clock" s={13} /> {c.days === 0 ? "σήμερα εδώ" : `${c.days} ${c.days === 1 ? "μέρα" : "μέρες"} εδώ`}</span>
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
