import Link from "next/link";
import type { Metadata } from "next";
import Image from "next/image";
import { SITE, ldJson } from "@/lib/site";
import { getProfile, homeOf } from "@/lib/auth";
import Icon, { type IconName } from "@/components/Icon";
import "../landing.css";

const TITLE = "Tutumu για επιχειρήσεις: δωρεάν σελίδα, ραντεβού online και πελάτες";
const DESC = "Για συνεργεία, ελαστικά, ηλεκτρολογεία, πλυντήρια, φανοποιεία, ηχοσυστήματα και detailing: δωρεάν σελίδα στον κατάλογο, ραντεβού online, κριτικές από πραγματικούς πελάτες και CRM πελατών.";
export const metadata: Metadata = {
  title: TITLE, description: DESC, alternates: { canonical: "/gia-epixeiriseis" },
  openGraph: { title: TITLE, description: DESC, url: "/gia-epixeiriseis" },
};

/* Real screens of the app (390×844 at 2x, demo data). Retake them when those screens change. */
function Phone({ src, alt, priority = false }: { src: string; alt: string; priority?: boolean }) {
  return <div className="phone"><Image src={`/screens/${src}.webp`} alt={alt} width={780} height={1688} priority={priority} sizes="(max-width: 900px) 300px, 320px" /></div>;
}

const BENEFITS: { pic: React.ReactNode; ic: IconName; t: string; d: string; pts: string[]; soon?: string[] }[] = [
  { pic: <Phone src="biz-page" alt="Σελίδα συνεργείου στον κατάλογο με ωράριο, διεύθυνση και κουμπιά για κλήση, Viber, WhatsApp και οδηγίες" />, ic: "store",
    t: "Σε βρίσκουν οι οδηγοί της περιοχής σου", d: "Φτιάχνεις δωρεάν τη σελίδα σου στον κατάλογο σε λίγα λεπτά: φωτογραφίες, υπηρεσίες με τιμές, ωράριο και μάρκες που εξυπηρετείς. Ο οδηγός σε καλεί, σου στέλνει σε Viber ή WhatsApp ή βρίσκει οδηγίες με ένα πάτημα.",
    pts: ["Σελίδα που εμφανίζεται στο Google", "Κλήση, Viber, WhatsApp, email και οδηγίες χάρτη", "Βλέπεις πόσοι είδαν τη σελίδα σου και πόσοι σε κάλεσαν"] },
  { pic: <Phone src="biz-dash" alt="Πίνακας επιχείρησης με αιτήματα ραντεβού, τα ραντεβού της ημέρας και των επόμενων ημερών" />, ic: "cal",
    t: "Ραντεβού online, χωρίς τηλέφωνα", d: "Οι οδηγοί κλείνουν ραντεβού σε ώρες που ορίζεις εσύ: σε συγκεκριμένη ώρα, σε χρονικά παράθυρα (π.χ. πρωί, απόγευμα) ή καθόλου online. Εγκρίνεις με ένα πάτημα και ο πελάτης παίρνει υπενθύμιση την προηγούμενη μέρα.",
    pts: ["Αιτήματα, σημερινά και επόμενα ραντεβού σε μία οθόνη", "Ωράριο, αργίες και πόσα αυτοκίνητα χωράνε την ώρα", "Υπενθύμιση στον πελάτη, λιγότερα χαμένα ραντεβού", "Βλέπεις αν ο οδηγός είναι αξιόπιστος: πόσα ραντεβού ολοκλήρωσε, ακύρωσε ή δεν ήρθε"] },
  { pic: <Phone src="biz-customers" alt="Πελάτες: σύνολα, επόμενα ραντεβού, εργασίες, τζίρος και αναζήτηση με όνομα, τηλέφωνο ή πινακίδα" />, ic: "users",
    t: "Οι πελάτες σου και το ιστορικό τους", d: "Γράφεις την εργασία με χιλιόμετρα, κόστος και τι έγινε, και μπαίνει στο βιβλίο service του πελάτη. Βρίσκεις πελάτη με την πινακίδα, το κινητό ή το email του και περνάς ραντεβού που έκλεισε από τηλέφωνο.",
    pts: ["Αναζήτηση με πινακίδα, κινητό ή email", "Ιστορικό κάθε αυτοκινήτου, ραντεβού και τζίρος ανά πελάτη", "Πρόσκληση με Viber, WhatsApp, SMS ή email σε πελάτες χωρίς λογαριασμό"] },
  { pic: <Phone src="booking" alt="Κλείσιμο ραντεβού από τον οδηγό: υπηρεσία, αυτοκίνητο, μέρα και ελεύθερες ώρες" />, ic: "star",
    t: "Κριτικές που εμπιστεύονται οι οδηγοί", d: "Κριτική γράφουν μόνο πελάτες που έκαναν πραγματικά εργασία σε σένα, οπότε μετράει. Απαντάς δημόσια και χτίζεις φήμη που φέρνει νέους πελάτες.",
    pts: ["Μόνο επιβεβαιωμένοι πελάτες", "Ποιότητα, εξυπηρέτηση και σχέση ποιότητας/τιμής", "Απαντάς σε κάθε κριτική", "Προσφορές στη σελίδα σου και στο γκαράζ των οδηγών, για όλες ή για συγκεκριμένες μάρκες"] },
];

const FAQ: [string, string][] = [
  ["Κοστίζει;", "Η σελίδα στον κατάλογο, τα ραντεβού online, οι κριτικές και οι πελάτες είναι δωρεάν. Δεν ζητάμε κάρτα."],
  ["Για ποιες επιχειρήσεις είναι;", "Γενικά συνεργεία, ελαστικά, ηλεκτρολογεία, πλυντήρια, φανοποιεία, ηχοσυστήματα και car detailing σε όλη την Ελλάδα."],
  ["Πόσο γρήγορα ξεκινάω;", "Η εγγραφή παίρνει 2 λεπτά. Βάζεις φωτογραφίες, υπηρεσίες και ωράριο, και η σελίδα δημοσιεύεται μόλις την ελέγξουμε."],
  ["Πρέπει να δέχομαι ραντεβού online;", "Όχι. Διαλέγεις εσύ: συγκεκριμένη ώρα, χρονικά παράθυρα ή καθόλου online. Και χωρίς ραντεβού online οι οδηγοί σε βρίσκουν και σε καλούν από τη σελίδα σου."],
  ["Τι βλέπω από τα στοιχεία των πελατών;", "Το όνομα, το κινητό και τα αυτοκίνητα όσων εξυπηρετείς. Το email ενός οδηγού δεν εμφανίζεται ποτέ στην επιχείρηση."],
];

const LD = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": `${SITE}/gia-epixeiriseis`, url: `${SITE}/gia-epixeiriseis`, name: TITLE, description: DESC, inLanguage: "el",
      breadcrumb: { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Tutumu", item: SITE }, { "@type": "ListItem", position: 2, name: "Για επιχειρήσεις", item: `${SITE}/gia-epixeiriseis` }] } },
    { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
};

export default async function Page() {
  const p = await getProfile();
  const cta = p?.role === "business" ? <Link className="btn yel lg" href={homeOf(p.role)}>Ο πίνακάς μου</Link> : <Link className="btn yel lg" href="/eggrafi/epixeirisi">Καταχώρισε την επιχείρησή σου</Link>;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(LD)} />
      <section className="lp-hero">
        <div className="lp-in">
          <div>
            <p className="eyebrow">Για επιχειρήσεις αυτοκινήτου</p>
            <h1>Περισσότεροι πελάτες, λιγότερα τηλέφωνα</h1>
            <p className="lead">Δωρεάν σελίδα στον κατάλογο, ραντεβού online και οι πελάτες σου με το ιστορικό τους σε ένα σημείο. Για συνεργεία, ελαστικά, ηλεκτρολογεία, πλυντήρια, φανοποιεία, ηχοσυστήματα και detailing.</p>
            <div className="row cta">{cta}<a className="btn ghost lg" href="#ofeli">Τι κερδίζεις</a></div>
            <ul className="assure">
              <li><Icon n="check" s={16} /> Δωρεάν</li>
              <li><Icon n="check" s={16} /> Χωρίς κάρτα</li>
              <li><Icon n="check" s={16} /> Έτοιμο σε 2 λεπτά</li>
            </ul>
          </div>
          <Phone src="biz-dash" priority alt="Ο πίνακας της επιχείρησης στο Tutumu: αιτήματα ραντεβού και τα ραντεβού της ημέρας" />
        </div>
      </section>

      <section className="lp-sec" id="ofeli">
        <h2 className="sec-h">Τι κερδίζει η επιχείρησή σου</h2>
        {BENEFITS.map((b, i) => (
          <div className={"ben" + (i % 2 ? " rev-row" : "")} key={b.t}>
            <div className="pic">{b.pic}</div>
            <div className="ben-t">
              <span className="ben-ic"><Icon n={b.ic} s={22} /></span>
              <h3>{b.t}</h3>
              <p>{b.d}</p>
              <ul>
                {b.pts.map((x) => <li key={x}><Icon n="check" s={16} /> {x}</li>)}
                {b.soon?.map((x) => <li key={x} className="later"><Icon n="check" s={16} /> <span>{x} <span className="soon-tag">Σύντομα</span></span></li>)}
              </ul>
            </div>
          </div>
        ))}
      </section>

      <section className="lp-sec alt" id="pos">
        <h2 className="sec-h">Ξεκινάς σε 3 βήματα</h2>
        <ol className="steps">
          <li><span>1</span><h3>Κάνε εγγραφή</h3><p>Όνομα, είδος και διεύθυνση της επιχείρησης. Παίρνει 2 λεπτά.</p></li>
          <li><span>2</span><h3>Στήσε τη σελίδα σου</h3><p>Φωτογραφίες, υπηρεσίες με τιμές και ωράριο.</p></li>
          <li><span>3</span><h3>Δέξου πελάτες</h3><p>Μόλις την ελέγξουμε, η σελίδα δημοσιεύεται και δέχεσαι ραντεβού.</p></li>
        </ol>
        <div className="center">{cta}</div>
      </section>

      <section className="lp-sec narrow">
        <h2 className="sec-h">Συχνές ερωτήσεις</h2>
        <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </section>

      {p?.role !== "business" && (
        <section className="final">
          <h2>Η σελίδα σου στο Tutumu, δωρεάν.</h2>
          <p>Οι οδηγοί της περιοχής σου ψάχνουν ήδη συνεργείο. Φρόντισε να σε βρουν.</p>
          <Link className="btn yel lg" href="/eggrafi/epixeirisi">Καταχώρισε την επιχείρησή σου</Link>
        </section>
      )}
    </>
  );
}
