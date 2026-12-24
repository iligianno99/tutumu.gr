import DateInput from "@/components/DateInput";
import Icon from "@/components/Icon";
import { BUSINESS_TYPES } from "@/lib/auth";
import { today } from "@/lib/cars";
import { CONSENT, HEATS, PLATFORMS, SOURCES, isOpen, type Lead } from "@/lib/leads";
import DupCheck from "./DupCheck";

// The lead form fields, shared by "new lead" and "edit". A new lead asks the essentials first (fast on a phone outside the shop)
// and folds the rest under «Περισσότερα στοιχεία»; it also checks for duplicates while typing.
export default function LeadFields({ l, areas = [] }: { l?: Lead; areas?: string[] }) {
  const quick = !l;
  const needNext = !l || (isOpen(l.stage) && l.stage !== "new");
  const essentials = (
    <>
      <label className="ld-lbl" htmlFor="name"><Icon n="store" s={15} /> Επωνυμία επιχείρησης</label>
      <input id="name" name="name" required defaultValue={l?.name} maxLength={160} autoComplete="off" />
      <div className="two">
        <div><label className="ld-lbl" htmlFor="phone"><Icon n="phone" s={15} /> Τηλέφωνο</label><input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={l?.phone ?? ""} /></div>
        <div><label className="ld-lbl" htmlFor="area"><Icon n="pin" s={15} /> Περιοχή</label><input id="area" name="area" list="ld-areas" defaultValue={l?.area ?? ""} placeholder="π.χ. Χαλάνδρι" /></div>
      </div>
      {areas.length ? <datalist id="ld-areas">{areas.map((a) => <option key={a} value={a} />)}</datalist> : null}
      {quick ? <DupCheck /> : null}
      <div className="two">
        <div><label className="ld-lbl" htmlFor="type"><Icon n="wrench" s={15} /> Είδος</label>
          <select id="type" name="type" defaultValue={l?.type ?? ""}><option value="">—</option>{BUSINESS_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div><label className="ld-lbl" htmlFor="source"><Icon n="globe" s={15} /> Πηγή</label>
          <select id="source" name="source" defaultValue={l?.source ?? ""}><option value="">—</option>{[...new Set([...SOURCES, ...(l?.source ? [l.source] : [])])].map((s) => <option key={s}>{s}</option>)}</select></div>
      </div>
      <fieldset className="ld-fs ld-plat">
        <legend className="ld-lbl"><Icon n="store" s={15} /> Είναι ήδη σε ανταγωνιστική πλατφόρμα;</legend>
        <div className="chips ld-kinds">
          {PLATFORMS.map(([k, t]) => <label key={k} className="chip"><input type="checkbox" name="platforms" value={k} defaultChecked={l?.platforms?.includes(k)} /><Icon n="check" s={14} /> {t}</label>)}
        </div>
        <input name="platforms_other" aria-label="Ποια άλλη πλατφόρμα" placeholder="Άλλη: ποια;" defaultValue={l?.platforms_other ?? ""} maxLength={160} className="ld-plat-o" />
      </fieldset>
      <fieldset className="ld-fs">
        <legend className="ld-lbl"><Icon n="thermo" s={15} /> Ενδιαφέρον: πόσο ζεστό είναι;</legend>
        <div className="chips ld-kinds ld-heats">
          {HEATS.map(([k, t, ic]) => <label key={k} className={`chip h-${k}`}><input type="radio" name="heat" value={k} defaultChecked={(l?.heat ?? "normal") === k} /><Icon n={ic} s={14} /> {t}</label>)}
        </div>
      </fieldset>
      <div className="two">
        <div><label className="ld-lbl" htmlFor="next_action"><Icon n="flag" s={15} /> Επόμενη ενέργεια</label><input id="next_action" name="next_action" defaultValue={l ? l.next_action ?? "" : "Πρώτη επαφή"} placeholder="π.χ. Τηλέφωνο για παρουσίαση" /></div>
        <div><label className="ld-lbl" htmlFor="next_at"><Icon n="cal" s={15} /> Πότε</label><DateInput id="next_at" name="next_at" defaultValue={l ? l.next_at ?? "" : today()} required={needNext} /></div>
      </div>
    </>
  );
  const rest = (
    <>
      <label className="ld-lbl" htmlFor="address"><Icon n="map" s={15} /> Διεύθυνση</label>
      <input id="address" name="address" defaultValue={l?.address ?? ""} />
      <label className="ld-lbl" htmlFor="contact_name"><Icon n="user" s={15} /> Υπεύθυνος</label><input id="contact_name" name="contact_name" defaultValue={l?.contact_name ?? ""} />
      <div className="two">
        <div><label className="ld-lbl" htmlFor="email"><Icon n="mail" s={15} /> Email</label><input id="email" name="email" type="email" defaultValue={l?.email ?? ""} /></div>
        <div><label className="ld-lbl" htmlFor="website"><Icon n="globe" s={15} /> Ιστοσελίδα</label><input id="website" name="website" defaultValue={l?.website ?? ""} /></div>
      </div>
      <div className="ld-three">
        <div><label className="ld-lbl" htmlFor="facebook"><Icon n="facebook" s={15} /> Facebook</label><input id="facebook" name="facebook" defaultValue={l?.facebook ?? ""} placeholder="σελίδα ή link" maxLength={200} /></div>
        <div><label className="ld-lbl" htmlFor="instagram"><Icon n="instagram" s={15} /> Instagram</label><input id="instagram" name="instagram" defaultValue={l?.instagram ?? ""} placeholder="@όνομα ή link" maxLength={200} /></div>
        <div><label className="ld-lbl" htmlFor="tiktok"><Icon n="tiktok" s={15} /> TikTok</label><input id="tiktok" name="tiktok" defaultValue={l?.tiktok ?? ""} placeholder="@όνομα ή link" maxLength={200} /></div>
      </div>
      <label className="ld-lbl" htmlFor="consent"><Icon n="shield" s={15} /> Άδεια για μηνύματα</label>
      <select id="consent" name="consent" defaultValue={l?.consent ?? "cold"}>{Object.entries(CONSENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <label className="ld-lbl" htmlFor="consent_note">Πώς και πότε δόθηκε η άδεια</label>
      <input id="consent_note" name="consent_note" defaultValue={l?.consent_note ?? ""} placeholder="π.χ. προφορικά στο τηλέφωνο 12/12" />
      <label className="check" style={{ marginTop: 10 }}><input type="checkbox" name="do_not_contact" defaultChecked={l?.do_not_contact} /> <span>Ζήτησε να μην επικοινωνήσουμε ξανά</span></label>
      <div className="two">
        <div><label className="ld-lbl" htmlFor="plan"><Icon n="badge" s={15} /> Πακέτο</label><input id="plan" name="plan" defaultValue={l?.plan ?? ""} placeholder="π.χ. Pro" /></div>
        <div><label className="ld-lbl" htmlFor="mrr"><Icon n="euro" s={15} /> Μηνιαίο ποσό (€)</label><input id="mrr" name="mrr" inputMode="decimal" defaultValue={l?.mrr ?? ""} /></div>
      </div>
      <label className="ld-lbl" htmlFor="notes"><Icon n="note" s={15} /> Σημειώσεις</label>
      <textarea id="notes" name="notes" rows={3} defaultValue={l?.notes ?? ""} />
    </>
  );
  return quick ? <>{essentials}<details className="ld-more"><summary><Icon n="plus" s={16} /> Περισσότερα στοιχεία</summary>{rest}</details></> : <>{essentials}{rest}</>;
}
