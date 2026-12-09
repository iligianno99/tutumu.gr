import { quota } from "@/lib/mail";

// Today's Brevo sending allowance as a meter. `need` = emails about to be sent.
export default async function MailQuota({ need = 0 }: { need?: number }) {
  const q = await quota();
  if ("error" in q) return <p className="meta mq-err">Όριο αποστολής: {q.error}</p>;
  const pct = q.limit ? Math.min(100, Math.round((q.used / q.limit) * 100)) : 0;
  const after = q.left - need;
  const tone = q.left === 0 || after < 0 ? "bad" : pct >= 80 || (need && after < q.limit * 0.2) ? "warn" : "ok";
  const needPct = q.limit ? Math.min(100 - pct, Math.round((Math.min(need, q.left) / q.limit) * 100)) : 0;
  return (
    <div className={`mq mq-${tone}`}>
      <div className="mq-h">
        <b>Email σήμερα</b>
        <span><b>{q.used}</b> από {q.limit} · απομένουν <b>{q.left}</b></span>
      </div>
      <div className="mq-bar" role="meter" aria-valuemin={0} aria-valuemax={q.limit} aria-valuenow={q.used} aria-label={`Email σήμερα: ${q.used} από ${q.limit}`}>
        <i style={{ width: `${pct}%` }} />
        {need ? <i className="mq-need" style={{ width: `${needPct}%` }} /> : null}
      </div>
      <p className="meta">
        {tone === "bad" ? (need && q.left > 0 ? `⚠ Θέλεις ${need} αλλά απομένουν ${q.left}. Στείλε σε λιγότερους ή αύριο.` : "⚠ Έφτασες το όριο για σήμερα. Ξαναρχίζει αύριο.")
          : need ? `Μετά την αποστολή θα απομένουν ${after}.` : ""}
        {q.plan === "free" ? `${need || tone === "bad" ? " " : ""}Δωρεάν πλάνο Brevo: 300 email την ημέρα.` : ""}
      </p>
    </div>
  );
}
