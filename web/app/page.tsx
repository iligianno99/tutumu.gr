import Link from "next/link";
import type { Metadata } from "next";
import Image from "next/image";
import { SITE, ldJson } from "@/lib/site";
import { getProfile, homeOf } from "@/lib/auth";
import KteoTry from "@/components/KteoTry";
import Icon from "@/components/Icon";
import { GUIDES } from "@/lib/guides";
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

/* Real screens of the app (390×844 at 2x, demo data), in a straight phone frame. Retake them when those screens change. */
function Phone({ src, alt, h = 1688, priority = false }: { src: string; alt: string; h?: number; priority?: boolean }) {
  return (
    <div className="phone">
      <Image src={`/screens/${src}.webp`} alt={alt} width={780} height={h} priority={priority} sizes="(max-width: 900px) 300px, 320px" />
    </div>
  );
}

type Benefit = { pic: React.ReactNode; ic: keyof typeof I; t: string; d: string; pts: string[]; soon?: string[]; badge?: boolean; link?: [string, string] };
const BENEFITS: Benefit[] = [
  { pic: <Phone src="app-inbox" alt="Ειδοποιήσεις για ασφάλεια και ΚΤΕΟ που λήγουν σύντομα" />, ic: "bell" as const, t: "Δεν ξεχνάς ποτέ ΚΤΕΟ, ασφάλεια ή service", d: "Σου στέλνουμε υπενθύμιση 30 και 7 μέρες πριν από κάθε λήξη. Χωρίς πρόστιμα, χωρίς ανασφάλιστο αυτοκίνητο.", pts: ["ΚΤΕΟ, ασφάλεια, τέλη, λάδια και service ανά μήνες ή χιλιόμετρα", "Email και ειδοποίηση στο κινητό", "Για όλα τα αυτοκίνητα του σπιτιού"] },
  { pic: <Phone src="biz-page" alt="Σελίδα συνεργείου στον κατάλογο με ωράριο, διεύθυνση και κουμπιά για κλήση, Viber, WhatsApp και οδηγίες" />, ic: "pin" as const, t: "Βρίσκεις συνεργείο κοντά σου", d: "Ψάχνεις ανά είδος, περιοχή και μάρκα. Βλέπεις υπηρεσίες με τιμές, ωράριο και κριτικές που γράφουν μόνο όσοι έκαναν πραγματικά εργασία εκεί.", pts: ["Συνεργεία, ελαστικά, ηλεκτρολογεία, πλυντήρια, φανοποιεία, detailing", "Μόνο επιβεβαιωμένες κριτικές από πελάτες", "Κλήση, Viber, WhatsApp και οδηγίες", "Προσφορές για τη μάρκα του αυτοκινήτου σου"], link: ["/epixeiriseis", "Δες τον κατάλογο"] },
  { pic: <Phone src="booking" alt="Κλείσιμο ραντεβού: υπηρεσία, αυτοκίνητο, μέρα και ελεύθερες ώρες" />, ic: "cal" as const, t: "Κλείνεις ραντεβού online, σε 30 δευτερόλεπτα", d: "Διαλέγεις ώρα ή χρονικό παράθυρο (π.χ. πρωί) που σε βολεύει, χωρίς τηλέφωνα και αναμονή. Η επιχείρηση επιβεβαιώνει και σου θυμίζουμε την προηγούμενη μέρα. Μόλις τελειώσει, η εργασία μπαίνει μόνη της στο βιβλίο service.", pts: ["Ελεύθερες ώρες σε πραγματικό χρόνο", "Επιβεβαίωση και υπενθύμιση ραντεβού", "Ακύρωση με ένα πάτημα"] },
  { pic: <Phone src="app-history" alt="Βιβλίο service με εργασίες, χιλιόμετρα και κόστος" />, ic: "book" as const, t: "Το βιβλίο service σου, πάντα μαζί σου", d: "Κάθε εργασία με ημερομηνία, χιλιόμετρα, κόστος και φωτογραφίες, και οι σημαντικές (ιμάντας, συμπλέκτης, φρένα) ξεχωρίζουν. Όταν πουλάς, δείχνεις ιστορικό που ο αγοραστής μπορεί να επαληθεύσει.", pts: ["Μπαίνει αυτόματα από τα συνεργεία", "Ξέρεις πόσα ξοδεύεις τον χρόνο", "Καλύτερη τιμή στη μεταπώληση"] },
];

const FAQ = [
  ["Είναι δωρεάν;", "Ναι. Για τους οδηγούς η εγγραφή, το γκαράζ, οι υπενθυμίσεις, ο κατάλογος και τα ραντεβού είναι δωρεάν. Δεν ζητάμε κάρτα."],
  ["Ποιος βλέπει τα στοιχεία μου;", "Μόνο εσύ και οι επιχειρήσεις που σε εξυπηρετούν (ραντεβού ή εργασία στο αυτοκίνητό σου). Μια επιχείρηση σε βρίσκει μόνο αν ξέρει ολόκληρο το κινητό ή το email σου, και βλέπει μόνο το μικρό σου όνομα και τα αυτοκίνητα. Αν δεις εργασία που δεν αναγνωρίζεις, την αφαιρείς με ένα πάτημα. Δεν πουλάμε και δεν δίνουμε στοιχεία σε τρίτους. Προσφορές λαμβάνεις μόνο αν το επιλέξεις, και η επιχείρηση δεν βλέπει ποτέ το email σου. Από τον λογαριασμό σου κατεβάζεις ή διαγράφεις τα δεδομένα σου όποτε θέλεις."],
  ["Πώς έρχονται οι υπενθυμίσεις;", "Με email και ειδοποίηση, 30 και 7 μέρες πριν από κάθε λήξη. Ρυθμίζεις ποιες θέλεις από τον λογαριασμό σου."],
  ["Έχω επιχείρηση. Τι κερδίζω;", "Δωρεάν σελίδα στον κατάλογο που βρίσκουν οι οδηγοί της περιοχής σου, με υπηρεσίες, τιμές, ωράριο και φωτογραφίες. Διαλέγεις πώς κλείνουν ραντεβού: σε συγκεκριμένη ώρα, σε χρονικά παράθυρα που ορίζεις εσύ (π.χ. πρωί, μεσημέρι, απόγευμα) ή καθόλου online, και κάθε ολοκληρωμένη εργασία μπαίνει στο βιβλίο service του πελάτη. Κριτικές γράφουν μόνο πελάτες σου, και μπορείς να απαντάς. Η σελίδα δημοσιεύεται μόλις την ελέγξουμε. Περνάς κι εσύ ραντεβού ή εργασίες για πελάτες που σε πήραν τηλέφωνο: τους βρίσκεις με κινητό ή email, κι αν δεν έχουν λογαριασμό τους στέλνεις πρόσκληση με Viber, WhatsApp, SMS ή email. Στους Πελάτες έχεις ένα μικρό CRM: λίστα με φίλτρα και αναζήτηση, ραντεβού, εργασίες και τζίρο ανά πελάτη, και το ιστορικό κάθε αυτοκινήτου."],
];

export const metadata: Metadata = { alternates: { canonical: "/" } };

const LD = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE}/#org`, name: "Tutumu", url: SITE, logo: { "@type": "ImageObject", url: `${SITE}/logo.png`, width: 512, height: 512 }, areaServed: "GR" },
    { "@type": "WebSite", "@id": `${SITE}/#site`, name: "Tutumu", url: SITE, inLanguage: "el", publisher: { "@id": `${SITE}/#org` },
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE}/epixeiriseis?q={q}` }, "query-input": "required name=q" } },
    { "@type": "WebApplication", name: "Tutumu", url: SITE, applicationCategory: "LifestyleApplication", operatingSystem: "Web, iOS, Android",
      description: "Υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service, συνεργεία με τιμές και κριτικές, ραντεβού online και ψηφιακό βιβλίο service.",
      offers: { "@type": "Offer", price: 0, priceCurrency: "EUR" }, inLanguage: "el" },
    { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
};

export default async function Home() {
  const p = await getProfile();
  const cta = p ? (
    <Link className="btn yel lg" href={homeOf(p.role)}>Ο λογαριασμός μου</Link>
  ) : (
    <Link className="btn yel lg" href="/eggrafi">Ξεκίνα δωρεάν</Link>
  );
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(LD)} />
      <section className="lp-hero">
        <div className="lp-in">
          <div>
            <p className="eyebrow">Για κάθε οδηγό στην Ελλάδα</p>
            <h1>Η πιο σύγχρονη εφαρμογή για το αυτοκίνητό σου</h1>
            <p className="lead">Υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service, συνεργεία με πραγματικές κριτικές και ραντεβού online.</p>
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
          <Phone src="app-garage" priority alt="Το γκαράζ στην εφαρμογή Tutumu: το αυτοκίνητό σου, οι ημερομηνίες του, τα ραντεβού και οι προσφορές" />
        </div>
      </section>

      <section className="strip" aria-label="Τι κερδίζεις">
        {[["bell", "Υπενθύμιση 30 και 7 μέρες πριν"], ["star", "Κριτικές μόνο από πελάτες"], ["cal", "Ραντεβού χωρίς τηλέφωνα"], ["shield", "Τα στοιχεία σου μένουν δικά σου"]].map(([n, t]) => (
          <div key={t}><Ico n={n as keyof typeof I} s={20} /> {t}</div>
        ))}
      </section>

      <section className="lp-sec narrow try-sec" id="dokimase" aria-label="Δοκίμασέ το">
        <KteoTry signedIn={!!p} />
      </section>

      <section className="lp-sec narrow lp-guide" aria-label="Χρήσιμα">
        <Link href={`/chrisima/${GUIDES[0].slug}`} className="lp-guide-a">
          <span className="lp-guide-ic"><Icon n={GUIDES[0].icon} s={22} /></span>
          <span><small className="lp-guide-k">Νέος οδηγός</small><b>{GUIDES[0].title}</b><small>{GUIDES[0].desc}</small></span>
          <Icon n="chevron" s={20} />
        </Link>
      </section>

      <section className="lp-sec" id="ofeli">
        <h2 className="sec-h">Γιατί οι οδηγοί χρησιμοποιούν το Tutumu</h2>
        {BENEFITS.map((b, i) => (
          <div className={"ben" + (i % 2 ? " rev-row" : "")} key={b.t}>
            <div className="pic">{b.pic}</div>
            <div className="ben-t">
              <span className="ben-ic"><Ico n={b.ic} /></span>
              <h3>{b.t}{b.badge && <span className="soon-tag">Σύντομα</span>}</h3>
              <p>{b.d}</p>
              <ul>
                {b.pts.map((x) => <li key={x}><Ico n="check" s={16} /> {x}</li>)}
                {b.soon?.map((x) => <li key={x} className="later"><Ico n="check" s={16} /> <span>{x} <span className="soon-tag">Σύντομα</span></span></li>)}
              </ul>
              {b.link && <Link className="btn ghost" href={b.link[0]}>{b.link[1]}</Link>}
            </div>
          </div>
        ))}
      </section>

      <section className="lp-sec alt" id="pos">
        <h2 className="sec-h">Ξεκινάς σε 3 βήματα</h2>
        <ol className="steps">
          <li><span>1</span><h3>Κάνε εγγραφή</h3><p>Με Google ή email, δωρεάν. Χωρίς κάρτα.</p></li>
          <li><span>2</span><h3>Πρόσθεσε το αυτοκίνητο</h3><p>Πινακίδα, μάρκα, πότε λήγουν ΚΤΕΟ και ασφάλεια, χιλιόμετρα και τελευταίο service. Δύο λεπτά.</p></li>
          <li><span>3</span><h3>Ξέχασέ το</h3><p>Σου θυμίζουμε εμείς και κλείνεις ραντεβού όταν χρειαστεί.</p></li>
        </ol>
        {!p && <div className="center"><Link className="btn lg" href="/eggrafi">Δημιούργησε λογαριασμό</Link></div>}
      </section>

      <section className="lp-sec" id="epixeiriseis">
        <div className="bizband">
          <div>
            <p className="eyebrow">Για επιχειρήσεις</p>
            <h2>Έχεις συνεργείο ή επιχείρηση αυτοκινήτου;</h2>
            <p>Φτιάξε δωρεάν τη σελίδα σου στον κατάλογο σε λίγα λεπτά και δέξου ραντεβού online. Ολοκληρώνεις το ραντεβού και γράφεις την εργασία: είδος, χιλιόμετρα, κόστος και τι έγινε. Μπαίνει στο βιβλίο service του πελάτη, και ο πελάτης σε αξιολογεί.</p>
            <ul>
              <li><Ico n="check" s={16} /> Δωρεάν σελίδα στον κατάλογο</li>
              <li><Ico n="check" s={16} /> Ραντεβού online με επιβεβαίωση</li>
              <li><Ico n="check" s={16} /> Κριτικές από πραγματικούς πελάτες</li>
              <li><Ico n="check" s={16} /> Πελάτες και ιστορικό αυτοκινήτων</li>
              <li><Ico n="check" s={16} /> Ραντεβού από τηλέφωνο και πρόσκληση στον πελάτη</li>
            </ul>
          </div>
          <div className="bizband-cta">
            <Link className="btn yel lg" href="/gia-epixeiriseis">Δες τι κερδίζεις</Link>
            {!p && <Link className="btn ghost lg" href="/eggrafi/epixeirisi">Καταχώριση επιχείρησης</Link>}
          </div>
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
