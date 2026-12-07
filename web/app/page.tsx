import Link from "next/link";
import { getProfile, homeOf } from "@/lib/auth";
import "./landing.css";

/* Small inline icons (stroke follows currentColor). */
const I = {
  bell: <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />,
  pin: <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>,
  cal: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
  book: <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />,
  check: <path d="M20 6 9 17l-5-5" />,
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />,
  star: <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z" />,
};
const Ico = ({ n, s = 22 }: { n: keyof typeof I; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[n]}</svg>
);

/* Product pictures, drawn in HTML so they stay sharp and match the real app. */
function PhoneGarage() {
  return (
    <div className="phone" aria-hidden="true">
      <div className="ph-top"><b>Γκαράζ</b><span className="ph-dot" /></div>
      <div className="ph-car">
        <div><b>VW Golf</b><span>2018 · ΙΚΧ 4821</span></div>
        <span className="ph-km">84.300 km</span>
      </div>
      <div className="ph-due warn"><Ico n="bell" s={16} /><div><b>ΚΤΕΟ</b><span>σε 12 μέρες · 19 Δεκ</span></div></div>
      <div className="ph-due"><Ico n="shield" s={16} /><div><b>Ασφάλεια</b><span>σε 2 μήνες</span></div></div>
      <div className="ph-due"><Ico n="book" s={16} /><div><b>Service & λάδια</b><span>σε 5.700 km</span></div></div>
      <div className="ph-btn">Κλείσε ραντεβού</div>
    </div>
  );
}

function PicReminder() {
  return (
    <div className="pic" aria-hidden="true">
      <div className="note">
        <span className="note-ic"><Ico n="bell" s={18} /></span>
        <div><b>Το ΚΤΕΟ λήγει σε 7 μέρες</b><span>VW Golf · ΙΚΧ 4821. Κλείσε ραντεβού με ένα πάτημα.</span></div>
      </div>
      <div className="note dim">
        <span className="note-ic"><Ico n="shield" s={18} /></span>
        <div><b>Η ασφάλεια λήγει σε 30 μέρες</b><span>Toyota Yaris · ΚΗΝ 1290</span></div>
      </div>
    </div>
  );
}

function PicBusiness() {
  return (
    <div className="pic" aria-hidden="true">
      <div className="biz">
        <div className="biz-h"><span className="biz-logo">ΜΛ</span><div><b>Μηχανική Λάμπρου</b><span>Γενικό συνεργείο · Χαλάνδρι</span></div></div>
        <div className="stars">{[0, 1, 2, 3, 4].map((i) => <Ico key={i} n="star" s={16} />)}<b>4,9</b><span>(128 κριτικές)</span></div>
        <div className="rev"><span className="tag ok-tag"><Ico n="check" s={12} /> Επιβεβαιωμένος πελάτης</span><p>«Σωστή τιμή, έτοιμο την ίδια μέρα και μου έστειλαν φωτογραφίες από τα ανταλλακτικά.»</p></div>
      </div>
    </div>
  );
}

function PicBooking() {
  const slots = ["09:00", "10:30", "12:00", "14:30", "16:00", "17:30"];
  return (
    <div className="pic" aria-hidden="true">
      <div className="book">
        <b>Service & λάδια · Πέμπτη 10 Δεκ</b>
        <div className="slots">{slots.map((s, i) => <span key={s} className={i === 1 ? "on" : i === 3 ? "off" : ""}>{s}</span>)}</div>
        <div className="ph-btn">Επιβεβαίωση ραντεβού</div>
      </div>
    </div>
  );
}

function PicHistory() {
  const rows = [["Νοε 2026", "Service 80.000 km", "185 €"], ["Ιούν 2026", "Ελαστικά εμπρός", "240 €"], ["Δεκ 2025", "ΚΤΕΟ · πέρασε", "55 €"]];
  return (
    <div className="pic" aria-hidden="true">
      <div className="hist">
        {rows.map(([d, t, c]) => (
          <div className="hist-r" key={d}><span className="hist-dot" /><div><b>{t}</b><span>{d} · Μηχανική Λάμπρου</span></div><em>{c}</em></div>
        ))}
        <div className="hist-f"><Ico n="check" s={14} /> Ιστορικό για πώληση με κωδικό επαλήθευσης</div>
      </div>
    </div>
  );
}

const BENEFITS = [
  { pic: <PicReminder />, ic: "bell" as const, t: "Δεν ξεχνάς ποτέ ΚΤΕΟ, ασφάλεια ή service", d: "Σου στέλνουμε υπενθύμιση 30 και 7 μέρες πριν από κάθε λήξη. Χωρίς πρόστιμα, χωρίς ανασφάλιστο αυτοκίνητο.", pts: ["ΚΤΕΟ, ασφάλεια, τέλη, service, λάδια", "Email και ειδοποίηση στο κινητό", "Για όλα τα αυτοκίνητα του σπιτιού"] },
  { pic: <PicBusiness />, ic: "pin" as const, t: "Βρίσκεις συνεργείο που εμπιστεύεσαι", d: "Κριτικές γράφουν μόνο όσοι έκαναν πραγματικά εργασία εκεί. Βλέπεις τιμές, υπηρεσίες και ωράριο πριν πας.", pts: ["Μόνο επιβεβαιωμένες κριτικές", "Συνεργεία, ελαστικά, ηλεκτρολόγοι, πλυντήρια", "Προσφορές από επιχειρήσεις της περιοχής σου"] },
  { pic: <PicBooking />, ic: "cal" as const, t: "Κλείνεις ραντεβού online, σε 30 δευτερόλεπτα", d: "Διαλέγεις ώρα που σε βολεύει, χωρίς τηλέφωνα και αναμονή. Η επιχείρηση επιβεβαιώνει και σου θυμίζουμε την ημέρα.", pts: ["Ελεύθερες ώρες σε πραγματικό χρόνο", "Επιβεβαίωση και υπενθύμιση ραντεβού", "Ακύρωση ή αλλαγή με ένα πάτημα"] },
  { pic: <PicHistory />, ic: "book" as const, t: "Το βιβλίο service σου, πάντα μαζί σου", d: "Κάθε εργασία με ημερομηνία, χιλιόμετρα, κόστος και φωτογραφίες. Όταν πουλάς, δείχνεις ιστορικό που ο αγοραστής μπορεί να επαληθεύσει.", pts: ["Μπαίνει αυτόματα από τα συνεργεία", "Ξέρεις πόσα ξοδεύεις τον χρόνο", "Καλύτερη τιμή στη μεταπώληση"] },
];

const FAQ = [
  ["Είναι δωρεάν;", "Ναι. Για τους οδηγούς η εγγραφή, το γκαράζ, οι υπενθυμίσεις και τα ραντεβού είναι δωρεάν. Δεν ζητάμε κάρτα."],
  ["Ποιος βλέπει τα στοιχεία μου;", "Μόνο εσύ και οι επιχειρήσεις στις οποίες κλείνεις ραντεβού. Δεν πουλάμε και δεν δίνουμε στοιχεία σε τρίτους. Προσφορές λαμβάνεις μόνο αν το επιλέξεις, και η επιχείρηση δεν βλέπει ποτέ το email σου."],
  ["Πώς έρχονται οι υπενθυμίσεις;", "Με email και ειδοποίηση, 30 και 7 μέρες πριν από κάθε λήξη. Ρυθμίζεις ποιες θέλεις από τον λογαριασμό σου."],
  ["Έχω επιχείρηση. Τι κερδίζω;", "Δωρεάν σελίδα που βρίσκουν οι οδηγοί της περιοχής σου, ραντεβού online, λίστα πελατών με το ιστορικό των αυτοκινήτων τους και κριτικές από πραγματικούς πελάτες."],
];

export default async function Home() {
  const p = await getProfile();
  const cta = p ? (
    <Link className="btn yel lg" href={homeOf(p.role)}>Ο λογαριασμός μου</Link>
  ) : (
    <Link className="btn yel lg" href="/eggrafi">Ξεκίνα δωρεάν</Link>
  );
  return (
    <>
      <section className="lp-hero">
        <div className="lp-in">
          <div>
            <p className="eyebrow">Για κάθε οδηγό στην Ελλάδα</p>
            <h1>Όλα για το αυτοκίνητό σου, σε ένα μέρος.</h1>
            <p className="lead">Υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service, αξιόπιστα συνεργεία με πραγματικές κριτικές, και ραντεβού online.</p>
            <div className="row cta">
              {cta}
              {!p && <a className="btn ghost lg" href="#pos">Πώς δουλεύει</a>}
            </div>
            <ul className="assure">
              <li><Ico n="check" s={16} /> Δωρεάν για οδηγούς</li>
              <li><Ico n="check" s={16} /> Χωρίς κάρτα</li>
              <li><Ico n="check" s={16} /> Έτοιμο σε 1 λεπτό</li>
            </ul>
          </div>
          <PhoneGarage />
        </div>
      </section>

      <section className="strip" aria-label="Τι κερδίζεις">
        {[["bell", "Υπενθύμιση 30 και 7 μέρες πριν"], ["star", "Κριτικές μόνο από πελάτες"], ["cal", "Ραντεβού χωρίς τηλέφωνα"], ["shield", "Τα στοιχεία σου μένουν δικά σου"]].map(([n, t]) => (
          <div key={t}><Ico n={n as keyof typeof I} s={20} /> {t}</div>
        ))}
      </section>

      <section className="lp-sec" id="ofeli">
        <h2 className="sec-h">Γιατί οι οδηγοί χρησιμοποιούν το Tutumu</h2>
        {BENEFITS.map((b, i) => (
          <div className={"ben" + (i % 2 ? " rev-row" : "")} key={b.t}>
            {b.pic}
            <div className="ben-t">
              <span className="ben-ic"><Ico n={b.ic} /></span>
              <h3>{b.t}</h3>
              <p>{b.d}</p>
              <ul>{b.pts.map((x) => <li key={x}><Ico n="check" s={16} /> {x}</li>)}</ul>
            </div>
          </div>
        ))}
      </section>

      <section className="lp-sec alt" id="pos">
        <h2 className="sec-h">Ξεκινάς σε 3 βήματα</h2>
        <ol className="steps">
          <li><span>1</span><h3>Κάνε εγγραφή</h3><p>Με email, δωρεάν. Χωρίς κάρτα.</p></li>
          <li><span>2</span><h3>Πρόσθεσε το αυτοκίνητο</h3><p>Μάρκα, μοντέλο και πότε λήγουν ΚΤΕΟ και ασφάλεια.</p></li>
          <li><span>3</span><h3>Ξέχασέ το</h3><p>Σου θυμίζουμε εμείς και κλείνεις ραντεβού όταν χρειαστεί.</p></li>
        </ol>
        {!p && <div className="center"><Link className="btn lg" href="/eggrafi">Δημιούργησε λογαριασμό</Link></div>}
      </section>

      <section className="lp-sec" id="epixeiriseis">
        <div className="bizband">
          <div>
            <p className="eyebrow">Για επιχειρήσεις</p>
            <h2>Έχεις συνεργείο ή επιχείρηση αυτοκινήτου;</h2>
            <p>Πάρε δωρεάν σελίδα, ραντεβού online και πελάτες από την περιοχή σου. Κάθε εργασία μπαίνει στο βιβλίο service του πελάτη, και σε θυμάται για την επόμενη.</p>
            <ul>
              <li><Ico n="check" s={16} /> Δωρεάν καταχώριση</li>
              <li><Ico n="check" s={16} /> Ημερολόγιο ραντεβού</li>
              <li><Ico n="check" s={16} /> Πελάτες και ιστορικό αυτοκινήτων</li>
            </ul>
          </div>
          {!p && <Link className="btn yel lg" href="/eggrafi/epixeirisi">Καταχώριση επιχείρησης</Link>}
        </div>
      </section>

      <section className="lp-sec narrow">
        <h2 className="sec-h">Συχνές ερωτήσεις</h2>
        <div className="faq">
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      {!p && (
        <section className="final">
          <h2>Η επόμενη λήξη δεν θα σε βρει απροετοίμαστο.</h2>
          <p>Πρόσθεσε το αυτοκίνητό σου τώρα. Παίρνει ένα λεπτό.</p>
          <Link className="btn yel lg" href="/eggrafi">Ξεκίνα δωρεάν</Link>
        </section>
      )}
    </>
  );
}
