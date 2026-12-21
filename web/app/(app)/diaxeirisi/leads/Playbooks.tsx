import Icon from "@/components/Icon";
import CopyLink from "@/components/CopyLink";
import { PLAYBOOKS, fill } from "@/lib/playbooks";
import type { Lead } from "@/lib/leads";

// CRM playbooks (call scripts, messages, visit checklists). With a lead, texts are filled with its details.
export default function Playbooks({ lead, open }: { lead?: Lead | null; open?: string }) {
  return (
    <div className="pb-list">
      {PLAYBOOKS.map((p) => (
        <details key={p.k} id={`pb-${p.k}`} className="pb" open={open === p.k}>
          <summary><Icon n={p.icon} s={18} /> <b>{p.title}</b></summary>
          <p className="pb-meta"><span><Icon n="info" s={14} /> {p.when}</span><span><Icon n="flag" s={14} /> Στόχος: {p.goal}</span></p>
          <ol className="pb-steps">
            {p.steps.map((s, i) => {
              const t = fill(s.t, lead);
              return (
                <li key={i}>
                  <b>{s.h}{s.s ? <small> {s.s}</small> : null}</b>
                  {p.copy ? <><textarea readOnly rows={7} defaultValue={t} aria-label={s.h} /><CopyLink url={t} /></> : <p>«{t}»</p>}
                </li>
              );
            })}
          </ol>
          {p.objections?.length ? (
            <>
              <h3 className="pb-h"><Icon n="chat" s={16} /> Αν σε σταματήσουν</h3>
              <dl className="pb-obj">{p.objections.map(([q, a]) => <div key={q}><dt>«{q}»</dt><dd>«{fill(a, lead)}»</dd></div>)}</dl>
            </>
          ) : null}
          {p.tip ? <p className="pb-tip"><Icon n="spark" s={15} /> {fill(p.tip, lead)}</p> : null}
        </details>
      ))}
    </div>
  );
}
