import type { Metadata } from "next";
import RoadTaxCalc from "@/components/RoadTaxCalc";
import { getProfile } from "@/lib/auth";
import { CC_TABLE, NEDC, WLTP } from "@/lib/roadTax";
import { crumbs, ldJson, SITE } from "@/lib/site";
import { coverOf, guide, ARTICLE_BY, SOURCES } from "@/lib/guides";
import GuideSticky from "@/components/GuideSticky";
import { EndCta, GuideHead, Related, Sources, Toc } from "../parts";
import { fmtDate } from "@/lib/cars";
import "../chrisima.css";

const G = guide("teli-kykloforias-2027");
const PATH = `/chrisima/${G.slug}`;
const TITLE = "Τέλη κυκλοφορίας 2027: ποσά, πρόστιμο καθυστέρησης και υπολογιστής";
const DESC = "Η προθεσμία για τα τέλη κυκλοφορίας 2027 έληξε στις 31/12/2026. Πόσα πληρώνεις τώρα με την προσαύξηση, πώς τα πληρώνεις από το myCAR και υπολογιστής για το αυτοκίνητό σου.";

export const metadata: Metadata = {
  title: "Τέλη κυκλοφορίας 2027: ποσά, πρόστιμο καθυστέρησης και υπολογιστής",
  description: DESC,
  alternates: { canonical: PATH },
  openGraph: { title: TITLE, description: DESC, url: PATH, type: "article", publishedTime: G.published, modifiedTime: G.updated, images: [{ url: coverOf(G), width: 1200, height: 630, alt: G.title }] },
  twitter: { card: "summary_large_image", images: [coverOf(G)] },
};

const FAQ: [string, string][] = [
  ["Μέχρι πότε πληρώνω τα τέλη κυκλοφορίας 2027;", "Η προθεσμία έληξε στις 31 Δεκεμβρίου 2026. Μπορείς να τα πληρώσεις ακόμα από το myCAR, με προσαύξηση: +25% τον Ιανουάριο 2027, +50% τον Φεβρουάριο και +100% (διπλάσιο) από 1 Μαρτίου 2027."],
  ["Δεν πλήρωσα ως τις 31/12. Τι κάνω τώρα;", "Πλήρωσε όσο πιο γρήγορα γίνεται: η προσαύξηση ανεβαίνει κάθε μήνα μέχρι τον Μάρτιο. Το νέο ποσό με την προσαύξηση το βλέπεις στο ειδοποιητήριο του myCAR."],
  ["Πού βρίσκω το ειδοποιητήριο;", "Στην πλατφόρμα myCAR της ΑΑΔΕ (μέσω gov.gr), με τους κωδικούς Taxisnet. Εκεί βλέπεις το ποσό και τον κωδικό πληρωμής RF για κάθε όχημα."],
  ["Πώς πληρώνω;", "Με τον κωδικό RF από e-banking, σε ATM ή στο ταμείο τράπεζας, ή με κάρτα. Η πληρωμή φαίνεται στο myCAR μέσα σε λίγες εργάσιμες."],
  ["Χρειάζεται να βάλω σήμα στο παρμπρίζ;", "Όχι. Δεν υπάρχει πια σήμα: ο έλεγχος γίνεται ηλεκτρονικά από τον αριθμό κυκλοφορίας."],
  ["Τι γίνεται αν δεν κυκλοφορώ το αυτοκίνητο;", "Για να μην πληρώσεις τέλη για το 2027 έπρεπε να δηλώσεις ακινησία μέχρι τις 31/12/2026. Για το 2028 η προθεσμία είναι η 31/12/2027. Όσο είναι σε ακινησία, το όχημα δεν επιτρέπεται να κυκλοφορήσει."],
  ["Τα ηλεκτρικά πληρώνουν τέλη κυκλοφορίας;", "Όχι. Τα αμιγώς ηλεκτρικά και τα υδρογόνου έχουν μηδενικά τέλη."],
  ["Τι είναι η «πρώτη ταξινόμηση»;", "Η ημερομηνία που το αυτοκίνητο πήρε για πρώτη φορά πινακίδες κυκλοφορίας. Τη γράφει η άδεια κυκλοφορίας στο πεδίο Β. Δεν είναι το έτος κατασκευής ούτε η ημερομηνία που το αγόρασες εσύ."],
  ["Πώς βρίσκω τις εκπομπές CO₂;", "Στην άδεια κυκλοφορίας, στο πεδίο V.7 (g/km). Για αυτοκίνητα από το 2021 μετράει η τιμή WLTP."],
];

const TOC: [string, string][] = [["prothesmia", "Η προθεσμία έληξε: τι ισχύει τώρα"], ["pliromi", "Πώς πληρώνεις"], ["ypologismos", "Πώς υπολογίζονται"], ["akinisia", "Αν δεν κυκλοφορείς"], ["erotiseis", "Συχνές ερωτήσεις"]];

const n = (x: number) => x.toLocaleString("el-GR");
const range = (t: [number, number][], i: number) => `${i ? n(t[i - 1][0] + 1) : 0}${t[i][0] === Infinity ? "+" : `–${n(t[i][0])}`}`;

// Late surcharge by the Athens month of 2027 (the page is rendered per request, so it always shows today's).
function surcharge() {
  const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit" }).format(new Date()).split("-").map(Number);
  if (y < 2027) return null;
  return y > 2027 || m >= 3 ? { pct: 100, when: "από 1 Μαρτίου 2027" } : m === 2 ? { pct: 50, when: "τον Φεβρουάριο 2027" } : { pct: 25, when: "τον Ιανουάριο 2027" };
}

export default async function Page() {
  const p = await getProfile();
  const late = surcharge();
  const ld = [
    crumbs([["Tutumu", "/"], ["Χρήσιμα", "/chrisima"], ["Τέλη κυκλοφορίας 2027", PATH]]),
    { "@context": "https://schema.org", "@type": "Article", headline: TITLE, description: DESC, inLanguage: "el", url: `${SITE}${PATH}`, image: `${SITE}${coverOf(G)}`, datePublished: G.published, dateModified: G.updated, ...ARTICLE_BY, ...(SOURCES[G.slug] ? { citation: SOURCES[G.slug].map(([, u]) => u) } : {}) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];
  return (
    <main className="wrap gd">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(ld)} />
      <GuideHead g={G} lead={late ? `Η προθεσμία έληξε στις 31/12/2026. Αν δεν τα πλήρωσες, τα πληρώνεις ακόμα από το myCAR με προσαύξηση ${late.pct}% ${late.when}. Βάλε τα στοιχεία του αυτοκινήτου σου και δες το βασικό ποσό.` : "Πόσα πληρώνεις, μέχρι πότε και πώς. Βάλε τα στοιχεία του αυτοκινήτου σου και δες το ποσό."} />
      <div className="gd-keys">
        <div><b>31/12/2026</b><span>η προθεσμία έληξε</span></div>
        <div><b>myCAR</b><span>ειδοποιητήριο και κωδικός RF</span></div>
        <div><b>{late ? `+${late.pct}%` : "+25% έως +100%"}</b><span>{late ? `προσαύξηση ${late.when}` : "προσαύξηση αν αργήσεις"}</span></div>
      </div>

      <RoadTaxCalc signedIn={!!p} />

      <Toc items={TOC} />

      <h2 id="prothesmia">Η προθεσμία έληξε: τι ισχύει τώρα</h2>
      <p>Τα τέλη κυκλοφορίας για το 2027 πληρώνονταν <b>μέχρι τις 31 Δεκεμβρίου 2026</b>. Αν δεν τα πλήρωσες, το ειδοποιητήριο μένει στο myCAR και τα πληρώνεις ακόμα, με προσαύξηση που ανεβαίνει κάθε μήνα:</p>
      <ul>
        <li><b>Ιανουάριος 2027:</b> +25%</li>
        <li><b>Φεβρουάριος 2027:</b> +50%</li>
        <li><b>Από 1 Μαρτίου 2027:</b> +100% (διπλάσιο)</li>
      </ul>
      <p>Για ένα αυτοκίνητο με τέλη 150 € αυτό σημαίνει 187,50 € τον Ιανουάριο, 225 € τον Φεβρουάριο και 300 € από τον Μάρτιο. Όσο πιο γρήγορα πληρώσεις, τόσο λιγότερα δίνεις. Το ακριβές ποσό με την προσαύξηση το γράφει το ειδοποιητήριο.</p>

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
      <p>Για να μην πληρώσεις τέλη για το 2027, η <b>ακινησία</b> έπρεπε να δηλωθεί με κατάθεση πινακίδων <b>μέχρι τις 31/12/2026</b>. Αν δεν θα χρησιμοποιήσεις το αυτοκίνητο το 2028, η προθεσμία είναι η <b>31/12/2027</b>.</p>

      <EndCta signedIn={!!p} />

      <h2 id="erotiseis">Συχνές ερωτήσεις</h2>
      <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>

      <Related g={G} />
      {!p && <GuideSticky />}
      <Sources slug={G.slug} />
      <p className="gd-upd">Ενημερώθηκε {fmtDate(G.updated)}. Τα ποσά προκύπτουν από τους δημοσιευμένους πίνακες· το ποσό που ισχύει είναι αυτό στο ειδοποιητήριο του myCAR.</p>
    </main>
  );
}
