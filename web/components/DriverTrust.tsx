import { CUSTOMER_CRITERIA, RATING_MIN, stars1, trustLevel, type Trust } from "@/lib/bookings";
import Icon, { type IconName } from "@/components/Icon";

// How reliable a driver is with bookings, across all businesses on Tutumu (counts only).
export default function DriverTrust({ t, full = false }: { t?: Trust; full?: boolean }) {
  if (!t) return null;
  const lv = trustLevel(t);
  // [count, label, tone, icon]; tones colour only a non-zero count.
  const facts: [number, string, string, IconName][] = [
    [t.booked, "ραντεβού από την εφαρμογή", "", "cal"],
    [t.completed, t.completed === 1 ? "ολοκληρώθηκε" : "ολοκληρώθηκαν", "ok", "check"],
    [t.driver_cancel, "ακύρωσε ο ίδιος", t.late_cancel ? "mid" : "", "x"],
    [t.no_show, "δεν ήρθε", "bad", "alert"],
  ];
  return (
    <div className={`trust${full ? " full" : ""}`}>
      <span className={`trust-b ${lv.tone}`}><Icon n={lv.tone === "ok" ? "check" : lv.tone === "new" ? "user" : "info"} s={14} /> {lv.label}</span>
      <span className="trust-f">
        {facts.map(([n, l, c, i]) => <span key={l} className={`tf${c && n ? ` tf-${c}` : ""}`}><Icon n={i} s={13} /><b>{n}</b> {l}</span>)}
        {t.late_cancel > 0 && <span className="tf tf-mid"><Icon n="clock" s={13} /><b>{t.late_cancel}</b> την τελευταία μέρα</span>}
        {full && t.biz_cancel > 0 && <span className="tf"><Icon n="store" s={13} /><b>{t.biz_cancel}</b> ακύρωσαν επιχειρήσεις</span>}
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
