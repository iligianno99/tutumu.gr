import type { Metadata } from "next";
import RoadTaxCalc from "@/components/RoadTaxCalc";
import { getProfile } from "@/lib/auth";
import { CC_TABLE, NEDC, WLTP } from "@/lib/roadTax";
import { crumbs, ldJson, SITE } from "@/lib/site";
import { coverOf, guide } from "@/lib/guides";
import GuideSticky from "@/components/GuideSticky";
import { EndCta, GuideHead, Related, Toc } from "../parts";
import "../chrisima.css";

const G = guide("teli-kykloforias-2027");
const PATH = `/chrisima/${G.slug}`;
const TITLE = "Τέλη κυκλοφορίας 2027: ποσά, προθεσμία, πληρωμή και υπολογιστής";
const DESC = "Πόσα είναι τα τέλη κυκλοφορίας 2027 για το αυτοκίνητό σου, μέχρι πότε πληρώνονται (31/12/2026), πώς τα πληρώνεις από το myCAR και τι πρόστιμα έχει η καθυστέρηση.";

export const metadata: Metadata = {
  title: "Τέλη κυκλοφορίας 2027: ποσά, προθεσμία και υπολογιστής",
  description: DESC,
  alternates: { canonical: PATH },
  openGraph: { title: TITLE, description: DESC, url: PATH, type: "article", publishedTime: G.published, modifiedTime: G.updated, images: [{ url: coverOf(G), width: 1200, height: 630, alt: G.title }] },
  twitter: { card: "summary_large_image", images: [coverOf(G)] },
};

const FAQ: [string, string][] = [
  ["Μέχρι πότε πληρώνω τα τέλη κυκλοφορίας 2027;", "Μέχρι τις 31 Δεκεμβρίου 2026. Από 1 Ιανουαρίου 2027 ισχύουν προσαυξήσεις."],
  ["Πού βρίσκω το ειδοποιητήριο;", "Στην πλατφόρμα myCAR της ΑΑΔΕ (μέσω gov.gr), με τους κωδικούς Taxisnet. Εκεί βλέπεις το ποσό και τον κωδικό πληρωμής RF για κάθε όχημα."],
  ["Πώς πληρώνω;", "Με τον κωδικό RF από e-banking, σε ATM ή στο ταμείο τράπεζας, ή με κάρτα. Η πληρωμή φαίνεται στο myCAR μέσα σε λίγες εργάσιμες."],
  ["Χρειάζεται να βάλω σήμα στο παρμπρίζ;", "Όχι. Δεν υπάρχει πια σήμα: ο έλεγχος γίνεται ηλεκτρονικά από τον αριθμό κυκλοφορίας."],
  ["Τι γίνεται αν δεν κυκλοφορώ το αυτοκίνητο;", "Μπορείς να δηλώσεις ακινησία και να καταθέσεις τις πινακίδες μέχρι τις 31/12/2026, ώστε να μην πληρώσεις τέλη για το 2027. Όσο είναι σε ακινησία, το όχημα δεν επιτρέπεται να κυκλοφορήσει."],
  ["Τα ηλεκτρικά πληρώνουν τέλη κυκλοφορίας;", "Όχι. Τα αμιγώς ηλεκτρικά και τα υδρογόνου έχουν μηδενικά τέλη."],
  ["Τι είναι η «πρώτη ταξινόμηση»;", "Η ημερομηνία που το αυτοκίνητο πήρε για πρώτη φορά πινακίδες κυκλοφορίας. Τη γράφει η άδεια κυκλοφορίας στο πεδίο Β. Δεν είναι το έτος κατασκευής ούτε η ημερομηνία που το αγόρασες εσύ."],
  ["Πώς βρίσκω τις εκπομπές CO₂;", "Στην άδεια κυκλοφορίας, στο πεδίο V.7 (g/km). Για αυτοκίνητα από το 2021 μετράει η τιμή WLTP."],
];

const TOC: [string, string][] = [["prothesmia", "Μέχρι πότε πληρώνονται"], ["pliromi", "Πώς πληρώνεις"], ["ypologismos", "Πώς υπολογίζονται"], ["akinisia", "Αν δεν κυκλοφορείς"], ["erotiseis", "Συχνές ερωτήσεις"]];

const n = (x: number) => x.toLocaleString("el-GR");
const range = (t: [number, number][], i: number) => `${i ? n(t[i - 1][0] + 1) : 0}${t[i][0] === Infinity ? "+" : `–${n(t[i][0])}`}`;

export default async function Page() {
  const p = await getProfile();
  const ld = [
    crumbs([["Tutumu", "/"], ["Χρήσιμα", "/chrisima"], ["Τέλη κυκλοφορίας 2027", PATH]]),
    { "@context": "https://schema.org", "@type": "Article", headline: TITLE, description: DESC, inLanguage: "el", url: `${SITE}${PATH}`, image: `${SITE}${coverOf(G)}`, datePublished: G.published, dateModified: G.updated, publisher: { "@type": "Organization", name: "Tutumu", url: SITE } },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];
  return (
    <main className="wrap gd">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(ld)} />
      <GuideHead g={G} lead="Πόσα πληρώνεις, μέχρι πότε και πώς. Βάλε τα στοιχεία του αυτοκινήτου σου και δες το ποσό." />
      <div className="gd-keys">
        <div><b>31/12/2026</b><span>προθεσμία πληρωμής</span></div>
        <div><b>myCAR</b><span>ειδοποιητήριο και κωδικός RF</span></div>
        <div><b>+25% έως +100%</b><span>προσαύξηση αν αργήσεις</span></div>
      </div>

      <RoadTaxCalc signedIn={!!p} />

      <Toc items={TOC} />

      <h2 id="prothesmia">Μέχρι πότε πληρώνονται</h2>
      <p>Τα τέλη κυκλοφορίας για το 2027 πληρώνονται <b>μέχρι τις 31 Δεκεμβρίου 2026</b>. Τα ειδοποιητήρια έχουν ήδη αναρτηθεί στο myCAR. Αν αργήσεις, το ποσό αυξάνεται:</p>
      <ul>
        <li><b>Ιανουάριος 2027:</b> +25%</li>
        <li><b>Φεβρουάριος 2027:</b> +50%</li>
        <li><b>Από 1 Μαρτίου 2027:</b> +100% (διπλάσιο)</li>
      </ul>

      <h2 id="pliromi">Πώς πληρώνεις</h2>
      <ol>
        <li>Μπες στο <b>myCAR</b> της ΑΑΔΕ (από το gov.gr) με τους κωδικούς Taxisnet.</li>
        <li>Διάλεξε το όχημα και δες το ειδοποιητήριο με το ποσό και τον <b>κωδικό πληρωμής RF</b>.</li>
        <li>Πλήρωσε με τον κωδικό από e-banking, σε ATM, στο ταμείο τράπεζας ή με κάρτα.</li>
      </ol>
      <p>Δεν χρειάζεται σήμα στο παρμπρίζ: η πληρωμή ελέγχεται ηλεκτρονικά από τις πινακίδες.</p>

      <h2 id="ypologismos">Πώς υπολογίζονται</h2>
      <p>Το ποσό εξαρτάται από την <b>πρώτη ταξινόμηση</b>, δηλαδή την ημερομηνία που το αυτοκίνητο πήρε για πρώτη φορά πινακίδες (άδεια κυκλοφορίας, πεδίο Β). Δεν μετράει το έτος κατασκευής ούτε πότε το αγόρασες εσύ.</p>
      <h3>Ταξινόμηση έως 31/10/2010: με βάση τον κυβισμό</h3>
      <div className="gd-tbl"><table>
        <thead><tr><th>Κυβικά (cc)</th><th>Έως 2000</th><th>2001–2005</th><th>2006–2010</th></tr></thead>
        <tbody>{CC_TABLE.map((r, i) => <tr key={i}><td>{i ? n(CC_TABLE[i - 1][0] + 1) : 0}{r[0] === Infinity ? "+" : `–${n(r[0])}`}</td><td>{r[1]} €</td><td>{r[2]} €</td><td>{r[3]} €</td></tr>)}</tbody>
      </table></div>
      <p>Υβριδικά αυτής της περιόδου: έως 1.548 cc απαλλάσσονται, από 1.549 cc πληρώνουν το 60% της κλίμακας.</p>
      <h3>Από 1/11/2010: με βάση τις εκπομπές CO₂</h3>
      <p>Πολλαπλασιάζεις τα γραμμάρια CO₂ ανά χιλιόμετρο με το ποσό της κλίμακας όπου ανήκουν. Για παράδειγμα, 130 g/km WLTP × 0,64 € = 83,20 €.</p>
      <div className="gd-tbl"><table>
        <thead><tr><th>CO₂ (g/km)</th><th>1/11/2010 – 2020 (NEDC)</th></tr></thead>
        <tbody>{NEDC.map((r, i) => <tr key={i}><td>{range(NEDC, i)}</td><td>{r[1] ? `${n(r[1])} €/g` : "0"}</td></tr>)}</tbody>
      </table></div>
      <div className="gd-tbl"><table>
        <thead><tr><th>CO₂ (g/km)</th><th>Από 2021 (WLTP)</th></tr></thead>
        <tbody>{WLTP.map((r, i) => <tr key={i}><td>{range(WLTP, i)}</td><td>{r[1] ? `${n(r[1])} €/g` : "0"}</td></tr>)}</tbody>
      </table></div>
      <p>Ηλεκτρικά και υδρογόνου: 0 €.</p>

      <h2 id="akinisia">Αν δεν κυκλοφορείς το αυτοκίνητο</h2>
      <p>Αν δεν θα το χρησιμοποιήσεις το 2027, δήλωσε <b>ακινησία</b> και κατάθεσε τις πινακίδες <b>μέχρι τις 31/12/2026</b>. Έτσι δεν πληρώνεις τέλη για όσο διάστημα μένει σε ακινησία.</p>

      <EndCta signedIn={!!p} />

      <h2 id="erotiseis">Συχνές ερωτήσεις</h2>
      <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>

      <Related g={G} />
      {!p && <GuideSticky />}
      <p className="gd-upd">Ενημερώθηκε 09/12/2026. Τα ποσά προκύπτουν από τους δημοσιευμένους πίνακες· το ποσό που ισχύει είναι αυτό στο ειδοποιητήριο του myCAR.</p>
    </main>
  );
}
