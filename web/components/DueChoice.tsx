"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { DUE_ICON, fmtDate } from "@/lib/cars";
import type { dueChanges } from "@/components/JobForm";

// The due dates a job will change, each with a tick. Normal kinds are ticked by default and sent as `keep_due`
// when unticked, so advance_due_dates() leaves them alone. Package kinds of a service (`optional`) are a short
// list of their own, ticked only when already due by then (`suggest`, new jobs only), and sent as
// `keep_due` = `add_<kind>` when ticked. Used by drivers and businesses.
// `packOnly`: just the package list (a business customer without an account has no dates to show).
export default function DueChoice({ changes, initialKeep, whose = "στο αυτοκίνητο", packOnly = false }: {
  changes: ReturnType<typeof dueChanges>; initialKeep?: string[]; whose?: string; packOnly?: boolean;
}) {
  const editing = initialKeep !== undefined, init = initialKeep ?? [];
  // `keep` = kinds currently unticked.
  const [keep, setKeep] = useState<string[]>(() => [...init.filter((k) => !k.startsWith("add_")),
    ...changes.filter((c) => c.optional && !(init.includes(`add_${c.kind}`) || (!editing && c.suggest))).map((c) => c.kind)]);
  const toggle = (k: string, on: boolean) => setKeep(on ? keep.filter((x) => x !== k) : [...keep, k]);
  const main = packOnly ? [] : changes.filter((c) => !c.optional), pack = changes.filter((c) => c.optional && !c.keep);
  return (
    <div className="due-prev" aria-live="polite">
      {changes.length ? <>
        {!packOnly && <p className="due-prev-h"><Icon n="cal" s={16} /> <span><b>Αλλάζουν ημερομηνίες {whose}</b><small>Βγάλε το τικ από όποια δεν θέλεις να αλλάξει.</small></span></p>}
        {main.map((c) => c.keep ? (
          <p key={c.kind} className="due-keep"><span><b>{c.label}:</b> μένει {fmtDate(c.cur!)} (είναι πιο μετά από {fmtDate(c.next)})</span></p>
        ) : (
          <label key={c.kind} className={`check due-opt${keep.includes(c.kind) ? " off" : ""}`}>
            <input type="checkbox" checked={!keep.includes(c.kind)} onChange={(e) => toggle(c.kind, e.target.checked)} />
            <span><b>{c.label}</b><span className="dl">{c.cur ? <>από {fmtDate(c.cur)} σε <b>{fmtDate(c.next)}</b></> : <>νέα λήξη <b>{fmtDate(c.next)}</b></>}</span>
              <small>{keep.includes(c.kind) ? (c.cur ? `Δεν αλλάζει: μένει ${fmtDate(c.cur)}.` : "Δεν μπαίνει ημερομηνία.") : "Θα αλλάξει."}</small></span>
          </label>
        ))}
        {pack.length > 0 && <div className={`due-pack${packOnly ? " solo" : ""}`}>
          <p className="due-pack-h"><b>Τι άλλαξε στο service;</b><small>Εκτός από λάδια και φίλτρο λαδιού: τικ σε ό,τι άλλαξε. Γράφεται στο βιβλίο service{packOnly ? "" : " και μπαίνει η επόμενη αλλαγή"}.</small></p>
          {pack.map((c) => (
            <label key={c.kind} className={`due-pk${keep.includes(c.kind) ? "" : " on"}`}>
              <input type="checkbox" checked={!keep.includes(c.kind)} onChange={(e) => toggle(c.kind, e.target.checked)} />
              <Icon n={DUE_ICON[c.kind]} s={16} /><span>{c.label}</span>
              <small>{keep.includes(c.kind) ? (c.suggest ? `λήγει ${fmtDate(c.cur!)}` : "") : `νέα ${fmtDate(c.next)}`}</small>
            </label>
          ))}
        </div>}
        {keep.filter((k) => main.some((c) => c.kind === k && !c.keep)).map((k) => <input key={k} type="hidden" name="keep_due" value={k} />)}
        {pack.filter((c) => !keep.includes(c.kind)).map((c) => <input key={c.kind} type="hidden" name="keep_due" value={`add_${c.kind}`} />)}
      </> : packOnly ? null : <p className="meta">Αυτή η εργασία δεν αλλάζει καμία ημερομηνία.</p>}
    </div>
  );
}
