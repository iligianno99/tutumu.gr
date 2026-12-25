import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import { signUp } from "@/app/auth/actions";
import { BUSINESS_TYPES } from "@/lib/auth";
import AreaInput from "@/components/AreaInput";
import Pending from "@/components/Pending";
import SignUpSource from "@/components/SignUpSource";

// `invite`: sign-up from a business's invitation; the form is prefilled and the invitation is accepted after sign-up.
// `lead`: sign-up from a sales lead link; the business details are prefilled and the lead is linked to the new business.
export default function SignUpForm({ business, next, invite, lead, pre, preBiz, areas = [] }: { business: boolean; next?: string; invite?: string; lead?: string; pre?: { name: string; email: string; phone: string }; preBiz?: { name: string; type: string; address: string; area?: string }; areas?: string[] }) {
  return (
    <form action={signUp}><Pending /><SignUpSource />
      <input type="hidden" name="role" value={business ? "business" : "owner"} />
      {next && <input type="hidden" name="next" value={next} />}
      {invite && <input type="hidden" name="prosklisi" value={invite} />}
      {lead && <input type="hidden" name="lead" value={lead} />}
      {business ? (
        <>
          <label htmlFor="business_name">Επωνυμία επιχείρησης</label>
          <input id="business_name" name="business_name" required defaultValue={preBiz?.name} />
          <label htmlFor="business_type">Τύπος</label>
          <select id="business_type" name="business_type" defaultValue={preBiz?.type && BUSINESS_TYPES.includes(preBiz.type) ? preBiz.type : undefined}>{BUSINESS_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          <label htmlFor="address">Διεύθυνση</label>
          <input id="address" name="address" required placeholder="π.χ. Αγ. Παρασκευής 112, Χαλάνδρι 152 34" defaultValue={preBiz?.address} />
          <label htmlFor="area">Περιοχή <span className="opt">έτσι σε βρίσκουν στην αναζήτηση</span></label>
          <AreaInput areas={areas} defaultValue={preBiz?.area ?? ""} />
        </>
      ) : null}
      <label htmlFor="name">{business ? "Όνομα υπεύθυνου" : "Ονοματεπώνυμο"}</label>
      <input id="name" name="name" autoComplete="name" required defaultValue={pre?.name} />
      <label htmlFor="phone">Κινητό</label>
      <input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" required defaultValue={pre?.phone} />
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" autoComplete="email" required defaultValue={pre?.email} />
      <label htmlFor="password">Κωδικός (τουλάχιστον 8 χαρακτήρες)</label>
      <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} required />
      <div style={{ marginTop: 14, display: "grid", gap: 8 }}>
        <label className="check"><input type="checkbox" name="terms" required /> <span>Αποδέχομαι τους <Link href="/oroi">όρους χρήσης</Link> και την <Link href="/aporrito">πολιτική απορρήτου</Link></span></label>
        {business ? null : <label className="check"><input type="checkbox" name="marketing" /> <span>Θέλω να λαμβάνω προσφορές από επιχειρήσεις για τα αυτοκίνητά μου (το πολύ 1 την εβδομάδα)</span></label>}
      </div>
      <button className="btn full">{business ? "Εγγραφή επιχείρησης" : "Εγγραφή"}</button>
      {business ? <p className="meta">Η σελίδα σας γίνεται δημόσια μόλις την εγκρίνει η ομάδα του Tutumu.</p> : null}
    </form>
  );
}
