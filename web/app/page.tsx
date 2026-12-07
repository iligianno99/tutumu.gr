import Link from "next/link";
import { getProfile, homeOf } from "@/lib/auth";

export default async function Home() {
  const p = await getProfile();
  return (
    <>
      <section className="hero">
        <div className="in">
          <h1>Το αυτοκίνητό σου, χωρίς έγνοιες.</h1>
          <p>Βρες αξιόπιστο συνεργείο, κλείσε ραντεβού online και κράτα όλο το ιστορικό σε ένα σημείο.</p>
          <div className="row" style={{ marginTop: 20 }}>
            {p ? (
              <Link className="btn yel" href={homeOf(p.role)}>Ο λογαριασμός μου</Link>
            ) : (
              <>
                <Link className="btn yel" href="/eggrafi">Δωρεάν εγγραφή</Link>
                <Link className="btn ghost" href="/eggrafi/epixeirisi">Είμαι επιχείρηση</Link>
              </>
            )}
          </div>
        </div>
      </section>
      <div className="wrap">
        <div className="cards">
          {[["Βιβλίο service", "Κάθε εργασία με ημερομηνία, χιλιόμετρα, κόστος και φωτογραφίες."], ["Υπενθυμίσεις", "ΚΤΕΟ, ασφάλεια, service και λάδια, 30 και 7 μέρες πριν."], ["Επιβεβαιωμένες κριτικές", "Μόνο από πελάτες που έκαναν πραγματικά εργασία."]].map(([t, d]) => (
            <div className="panel" key={t}><h2>{t}</h2><p className="meta">{d}</p></div>
          ))}
        </div>
      </div>
    </>
  );
}
