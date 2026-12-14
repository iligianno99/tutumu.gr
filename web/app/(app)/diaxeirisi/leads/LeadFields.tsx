import DateInput from "@/components/DateInput";
import { BUSINESS_TYPES } from "@/lib/auth";
import { today } from "@/lib/cars";
import { CONSENT, SOURCES, isOpen, type Lead } from "@/lib/leads";
import DupCheck from "./DupCheck";

// The lead form fields, shared by "new lead" and "edit". A new lead asks the essentials first (fast on a phone outside the shop)
// and folds the rest under «Περισσότερα στοιχεία»; it also checks for duplicates while typing.
export default function LeadFields({ l, areas = [] }: { l?: Lead; areas?: string[] }) {
  const quick = !l;
  const needNext = !l || isOpen(l.stage);
  const essentials = (
    <>
      <label htmlFor="name">Επωνυμία επιχείρησης</label>
      <input id="name" name="name" required defaultValue={l?.name} maxLength={160} autoComplete="off" />
      <div className="two">
        <div><label htmlFor="phone">Τηλέφωνο</label><input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={l?.phone ?? ""} /></div>
        <div><label htmlFor="area">Περιοχή</label><input id="area" name="area" list="ld-areas" defaultValue={l?.area ?? ""} placeholder="π.χ. Χαλάνδρι" /></div>
      </div>
      {areas.length ? <datalist id="ld-areas">{areas.map((a) => <option key={a} value={a} />)}</datalist> : null}
      {quick ? <DupCheck /> : null}
      <div className="two">
        <div><label htmlFor="type">Είδος</label>
          <select id="type" name="type" defaultValue={l?.type ?? ""}><option value="">—</option>{BUSINESS_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div><label htmlFor="source">Πηγή</label>
          <select id="source" name="source" defaultValue={l?.source ?? ""}><option value="">—</option>{[...new Set([...SOURCES, ...(l?.source ? [l.source] : [])])].map((s) => <option key={s}>{s}</option>)}</select></div>
      </div>
      <div className="two">
        <div><label htmlFor="next_action">Επόμενη ενέργεια</label><input id="next_action" name="next_action" defaultValue={l ? l.next_action ?? "" : "Πρώτη επαφή"} placeholder="π.χ. Τηλέφωνο για παρουσίαση" /></div>
        <div><label htmlFor="next_at">Πότε</label><DateInput id="next_at" name="next_at" defaultValue={l ? l.next_at ?? "" : today()} required={needNext} /></div>
      </div>
    </>
  );
  const rest = (
    <>
      <label htmlFor="address">Διεύθυνση</label>
      <input id="address" name="address" defaultValue={l?.address ?? ""} />
      <label htmlFor="contact_name">Υπεύθυνος</label><input id="contact_name" name="contact_name" defaultValue={l?.contact_name ?? ""} />
      <div className="two">
        <div><label htmlFor="email">Email</label><input id="email" name="email" type="email" defaultValue={l?.email ?? ""} /></div>
        <div><label htmlFor="website">Ιστοσελίδα ή Facebook</label><input id="website" name="website" defaultValue={l?.website ?? ""} /></div>
      </div>
      <label htmlFor="consent">Άδεια για μηνύματα</label>
      <select id="consent" name="consent" defaultValue={l?.consent ?? "cold"}>{Object.entries(CONSENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <label htmlFor="consent_note">Πώς και πότε δόθηκε η άδεια</label>
      <input id="consent_note" name="consent_note" defaultValue={l?.consent_note ?? ""} placeholder="π.χ. προφορικά στο τηλέφωνο 12/12" />
      <label className="check" style={{ marginTop: 10 }}><input type="checkbox" name="do_not_contact" defaultChecked={l?.do_not_contact} /> <span>Ζήτησε να μην επικοινωνήσουμε ξανά</span></label>
      <div className="two">
        <div><label htmlFor="plan">Πακέτο</label><input id="plan" name="plan" defaultValue={l?.plan ?? ""} placeholder="π.χ. Pro" /></div>
        <div><label htmlFor="mrr">Μηνιαίο ποσό (€)</label><input id="mrr" name="mrr" inputMode="decimal" defaultValue={l?.mrr ?? ""} /></div>
      </div>
      <label htmlFor="notes">Σημειώσεις</label>
      <textarea id="notes" name="notes" rows={3} defaultValue={l?.notes ?? ""} />
    </>
  );
  return quick ? <>{essentials}<details className="ld-more"><summary>Περισσότερα στοιχεία</summary>{rest}</details></> : <>{essentials}{rest}</>;
}
