import Link from "next/link";
import { signUp } from "@/app/auth/actions";
import { BUSINESS_TYPES } from "@/lib/auth";
import Pending from "@/components/Pending";

export default function SignUpForm({ business, next }: { business: boolean; next?: string }) {
  return (
    <form action={signUp}><Pending />
      <input type="hidden" name="role" value={business ? "business" : "owner"} />
      {next && <input type="hidden" name="next" value={next} />}
      {business ? (
        <>
          <label htmlFor="business_name">Επωνυμία επιχείρησης</label>
          <input id="business_name" name="business_name" required />
          <label htmlFor="business_type">Τύπος</label>
          <select id="business_type" name="business_type">{BUSINESS_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          <label htmlFor="address">Διεύθυνση</label>
          <input id="address" name="address" required placeholder="π.χ. Αγ. Παρασκευής 112, Χαλάνδρι 152 34" />
        </>
      ) : null}
      <label htmlFor="name">{business ? "Όνομα υπεύθυνου" : "Ονοματεπώνυμο"}</label>
      <input id="name" name="name" autoComplete="name" required />
      <label htmlFor="phone">Κινητό</label>
      <input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" required />
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" autoComplete="email" required />
      <label htmlFor="password">Κωδικός (τουλάχιστον 8 χαρακτήρες)</label>
      <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      <div style={{ marginTop: 14, display: "grid", gap: 8 }}>
        <label className="check"><input type="checkbox" name="terms" required /> <span>Αποδέχομαι τους <Link href="/oroi">όρους χρήσης</Link> και την <Link href="/aporrito">πολιτική απορρήτου</Link></span></label>
        {business ? null : <label className="check"><input type="checkbox" name="marketing" /> <span>Θέλω να λαμβάνω προσφορές από επιχειρήσεις για τα αυτοκίνητά μου (το πολύ 1 την εβδομάδα)</span></label>}
      </div>
      <button className="btn full">{business ? "Εγγραφή επιχείρησης" : "Εγγραφή"}</button>
      {business ? <p className="meta">Η σελίδα σας γίνεται δημόσια μόλις την εγκρίνει η ομάδα του Tutumu.</p> : null}
    </form>
  );
}
