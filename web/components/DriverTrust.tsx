import { CUSTOMER_CRITERIA, RATING_MIN, stars1, trustLevel, type Trust } from "@/lib/bookings";
import Icon, { type IconName } from "@/components/Icon";

// How reliable a driver is with bookings, across all businesses on Tutumu (counts only).
export default function DriverTrust({ t, full = false, compact = false, self = false }: { t?: Trust; full?: boolean; compact?: boolean; self?: boolean }) {
  if (!t) return null;
  const lv = trustLevel(t);
  // self: the driver reads his own counts (Λογαριασμός), so the labels speak to him.
  const cancel = self ? "ακύρωσες εσύ" : "ακύρωσε ο οδηγός", noShow = self ? "δεν ήρθες" : "δεν ήρθε", booked = self ? "ραντεβού που έκλεισες στην εφαρμογή" : "ραντεβού από την εφαρμογή";
  if (compact) {
    // One line: the level and the counts as icon + number (labels in the tooltip and for screen readers).
    const c: [number, string, string, IconName][] = [[t.booked, booked, "", "cal"], [t.completed, t.completed === 1 ? "ολοκληρώθηκε" : "ολοκληρώθηκαν", "ok", "check"], [t.driver_cancel, cancel, t.late_cancel ? "mid" : "", "x"], [t.no_show, noShow, "bad", "alert"]];
    return (
      <div className="trust trust-c">
        <span className={`trust-b ${lv.tone}`}><Icon n={lv.tone === "ok" ? "check" : lv.tone === "new" ? "user" : "info"} s={14} /> {lv.label}</span>
        {c.map(([n, l, cl, i]) => <span key={l} className={`tf${cl && n ? ` tf-${cl}` : ""}`} title={l}><Icon n={i} s={13} /><b>{n}</b><span className="sr-only"> {l}</span></span>)}
        {t.communication != null && <span className="tf" title="Συνεννόηση / Πληρωμή"><Icon n="star" s={13} /><b>{stars1(Number(t.communication))}</b>/<b>{stars1(Number(t.payment))}</b></span>}
      </div>
    );
  }
  // [count, label, tone, icon]; tones colour only a non-zero count.
  const facts: [number, string, string, IconName][] = [
    [t.booked, booked, "", "cal"],
    [t.completed, t.completed === 1 ? "ολοκληρώθηκε" : "ολοκληρώθηκαν", "ok", "check"],
    [t.driver_cancel, cancel, t.late_cancel ? "mid" : "", "x"],
    [t.no_show, noShow, "bad", "alert"],
  ];
  return (
    <div className={`trust${full ? " full" : ""}`}>
      <span className={`trust-b ${lv.tone}`}><Icon n={lv.tone === "ok" ? "check" : lv.tone === "new" ? "user" : "info"} s={14} /> {lv.label}</span>
      <span className="trust-f">
        {facts.map(([n, l, c, i]) => <span key={l} className={`tf${c && n ? ` tf-${c}` : ""}`}><Icon n={i} s={13} /><b>{n}</b> {l}</span>)}
        {t.late_cancel > 0 && <span className="tf tf-mid"><Icon n="clock" s={13} /><b>{t.late_cancel}</b> {t.late_cancel === 1 ? "ακύρωση" : "ακυρώσεις"} την τελευταία μέρα</span>}
        {full && t.biz_cancel > 0 && <span className="tf"><Icon n="store" s={13} /><b>{t.biz_cancel}</b> {t.biz_cancel === 1 ? "ακυρώθηκε" : "ακυρώθηκαν"} από την επιχείρηση</span>}
      </span>
      {t.communication != null && (
        <span className="trust-f trust-r">
          {CUSTOMER_CRITERIA.map(([k, l]) => <span key={k} className="tf"><Icon n="star" s={13} /> {l} <b>{stars1(Number(t[k]))}</b></span>)}
          <span className="tf">από {t.rated} αξιολογήσεις</span>
        </span>
      )}
      {full && <small className="meta">Μετράει όλα τα ραντεβού του στο Tutumu, σε όλες τις επιχειρήσεις. {t.communication != null
        ? "Οι αξιολογήσεις είναι ο μέσος όρος όλων των επιχειρήσεων· κανείς δεν βλέπει ποιος έγραψε τι."
        : `Οι αξιολογήσεις των επιχειρήσεων (Συνεννόηση, Πληρωμή) φαίνονται από ${RATING_MIN} και πάνω.`}</small>}
    </div>
  );
}
