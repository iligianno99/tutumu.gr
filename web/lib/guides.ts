// Public guides for drivers («Χρήσιμα»): one entry per page under /chrisima, newest first. The index, the sitemap,
// share images and «Σχετικά» read this list. Cover: public/chrisima/<slug>.jpg (scripts/guide-cover.cjs, 1200x630).
import type { IconName } from "@/components/Icon";

export const CATEGORIES = ["Προθεσμίες", "Κόστη", "Συντήρηση", "Συγκρίσεις"] as const;
export type Guide = {
  slug: string; title: string; desc: string; icon: IconName; category: (typeof CATEGORIES)[number];
  published: string; updated: string; minutes: number;
};

export const GUIDES: Guide[] = [
  // Written guides, one every Monday (owner 01/01/2027), scheduled by `published`.
  { slug: "fortistes-pliromi-karta", title: "Ταχυφορτιστές: πληρώνεις με κάρτα από 1/1/2027", desc: "Οι δημόσιοι φορτιστές 50 kW και πάνω στους μεγάλους δρόμους δέχονται πλέον τραπεζική κάρτα, χωρίς εφαρμογή. Ποιους αφορά, πώς πληρώνεις και τι τιμή βλέπεις.", icon: "plug", category: "Κόστη", published: "2027-01-01", updated: "2027-01-01", minutes: 4 },
  { slug: "lampakia-tablo", title: "Λαμπάκια στο ταμπλό: τι σημαίνουν και ποια σε σταματάνε", desc: "Κόκκινο σταματάς, κίτρινο κλείνεις ραντεβού, πράσινο ή μπλε απλή ένδειξη. Τα πιο συχνά λαμπάκια με το σχήμα τους και τι κάνεις σε καθένα, και πότε το check engine θέλει να σταματήσεις.", icon: "alert", category: "Συντήρηση", published: "2027-01-01", updated: "2027-01-01", minutes: 4 },
  { slug: "fortisi-ilektrikou-spiti", title: "Φόρτιση ηλεκτρικού στο σπίτι: κόστος και wallbox", desc: "Πρίζα ή wallbox, κόστος εγκατάστασης, πόσο πληρώνεις ανά 100 χλμ., τι ισχύει στην πολυκατοικία και πώς φορτίζεις πιο φθηνά.", icon: "plug", category: "Κόστη", published: "2027-04-19", updated: "2027-04-19", minutes: 5 },
  { slug: "klimatismos-aftokinitou", title: "Κλιματισμός: πότε θέλει φρέον και service", desc: "Σημάδια ότι θέλει έλεγχο, τι περιλαμβάνει το service, φίλτρο καμπίνας, γιατί μυρίζει και πώς τον χρησιμοποιείς σωστά.", icon: "snow", category: "Συντήρηση", published: "2027-04-12", updated: "2027-04-12", minutes: 4 },
  { slug: "agora-metaxeirismenou", title: "Αγορά μεταχειρισμένου: τι ελέγχεις πριν πληρώσεις", desc: "Χαρτιά, ιστορικό, εξωτερικό, κινητήρας, δοκιμή και έλεγχος σε συνεργείο: η λίστα για μεταχειρισμένο χωρίς εκπλήξεις.", icon: "search", category: "Κόστη", published: "2027-04-05", updated: "2027-04-05", minutes: 5 },
  { slug: "metavivasi-aftokinitou", title: "Μεταβίβαση αυτοκινήτου: χαρτιά και κόστος", desc: "Πώς γίνεται online στο gov.gr, τι χρειάζεται πριν ξεκινήσεις, τι πληρώνεις, τι γίνεται με την ασφάλεια και τι ελέγχεις αν αγοράζεις.", icon: "key", category: "Κόστη", published: "2027-03-29", updated: "2027-03-29", minutes: 4 },
  { slug: "troxaio-filiki-dilosi", title: "Τροχαίο: τι κάνεις και πώς συμπληρώνεις τη φιλική δήλωση", desc: "Τα πρώτα λεπτά, πότε καλείς την Τροχαία, τι στοιχεία παίρνεις, πώς συμπληρώνεις τη φιλική δήλωση και πώς δηλώνεις τη ζημιά.", icon: "alert", category: "Προθεσμίες", published: "2027-03-22", updated: "2027-03-22", minutes: 5 },
  { slug: "mpataria-xeimona", title: "Μπαταρία τον χειμώνα: σημάδια ότι τελειώνει", desc: "Τα σημάδια ότι τελειώνει, γιατί το κρύο την κουράζει, πόσο κρατάει, μπρος με καλώδια χωρίς λάθη και τι θέλει το start-stop.", icon: "battery", category: "Συντήρηση", published: "2027-03-15", updated: "2027-03-15", minutes: 4 },
  { slug: "gadgets-aftokinitou", title: "Χρήσιμα gadgets για το αυτοκίνητο: τι αξίζει να έχεις", desc: "Βάση κινητού, φορτιστής, τρόμπα, booster μπαταρίας, μετρητής πίεσης, dashcam, OBD-II: τι βοηθάει πραγματικά και τι να προσέξεις.", icon: "spark", category: "Συντήρηση", published: "2027-03-08", updated: "2027-03-08", minutes: 4 },
  { slug: "ygro-ialokatharistiron", title: "Υγρό υαλοκαθαριστήρων: τι βάζεις χειμώνα και καλοκαίρι", desc: "Γιατί όχι σκέτο νερό, αντιπαγωτικό τον χειμώνα, υγρό για έντομα το καλοκαίρι, πώς το συμπληρώνεις και πότε αλλάζεις μάκτρα.", icon: "wiper", category: "Συντήρηση", published: "2027-03-01", updated: "2027-03-01", minutes: 3 },
  { slug: "ladi-kinitira", title: "Πώς ελέγχεις και πότε αλλάζεις λάδι", desc: "Έλεγχος με τον δείκτη σε 2 λεπτά, τι σημαίνει το χρώμα, κάθε πότε αλλάζει, τι είναι το 5W-30 και τι κάνεις αν ανάψει η λυχνία.", icon: "oil", category: "Συντήρηση", published: "2027-02-22", updated: "2027-02-22", minutes: 4 },
  { slug: "e-pass-attiki-odos", title: "E-pass Αττικής Οδού: πώς το βγάζεις, κόστος και εφαρμογή", desc: "Πώς το βγάζεις online ή από κοντά, τι κοστίζει το 2027, τι κάνεις από την εφαρμογή my e-PASS, πόσα γλιτώνεις και πώς το τοποθετείς.", icon: "euro", category: "Κόστη", published: "2027-02-15", updated: "2027-02-15", minutes: 5 },
  { slug: "karta-kafsaerion", title: "Κάρτα καυσαερίων 2027: πότε τη θέλεις και πόσο κοστίζει", desc: "Τι άλλαξε με τον νόμο του 2026, πότε σε καλύπτει το ΚΤΕΟ, πού τη βγάζεις, πόσο κοστίζει και τα πρόστιμα.", icon: "smoke", category: "Κόστη", published: "2027-02-08", updated: "2027-02-08", minutes: 4 },
  { slug: "kostos-service", title: "Πόσο κοστίζει ένα service: μικρό, μεγάλο και τα έξτρα", desc: "Ενδεικτικές τιμές για μικρό και μεγάλο service, τι περιλαμβάνει το καθένα, τι χρεώνεται έξτρα και πώς δεν πληρώνεις παραπάνω.", icon: "euro", category: "Κόστη", published: "2027-02-01", updated: "2027-02-01", minutes: 5 },
  { slug: "ananeosi-asfaleias", title: "Ανανέωση ασφάλειας αυτοκινήτου: τι κοιτάς πριν πληρώσεις", desc: "Καλύψεις, απαλλαγή, οδική βοήθεια, bonus-malus και προθεσμίες. Τι συγκρίνεις για να μην πληρώνεις για κάτι που δεν χρειάζεσαι.", icon: "shield", category: "Προθεσμίες", published: "2027-01-25", updated: "2027-01-25", minutes: 5 },
  { slug: "kteo", title: "ΚΤΕΟ: πότε λήγει, τι ελέγχεται και πόσο κοστίζει", desc: "Κάθε πότε περνάς ΚΤΕΟ, πώς βλέπεις πότε λήγει, τι ελέγχουν, τα συνηθισμένα «κοψίματα», το κόστος και τα πρόστιμα του νέου ΚΟΚ.", icon: "badge", category: "Προθεσμίες", published: "2027-01-18", updated: "2027-01-18", minutes: 6 },
  { slug: "lastixa-xeimona", title: "Λάστιχα τον χειμώνα: πίεση, φθορά και πότε αλλάζουν", desc: "Πώς μετράς πέλμα και πίεση, πώς διαβάζεις την ηλικία, τι σημαίνουν τα σήματα χειμερινού και πότε αξίζει η αλλαγή.", icon: "tyre", category: "Συντήρηση", published: "2027-01-11", updated: "2027-01-11", minutes: 5 },
  // Car comparisons (lib/comparisons.ts): one every Thursday, scheduled by `published`.
  { slug: "toyota-yaris-cross-vs-dacia-duster", title: "Toyota Yaris Cross ή Dacia Duster: ποιο σου κοστίζει λιγότερο;", desc: "Τα δύο υβριδικά μικρά SUV δίπλα δίπλα: τιμή, καύσιμα, τέλη κυκλοφορίας, χώρος και εγγύηση. Και ποιο ταιριάζει σε σένα.", icon: "car", category: "Συγκρίσεις", published: "2026-12-24", updated: "2026-12-24", minutes: 5 },
  { slug: "kia-sportage-vs-hyundai-tucson", title: "Kia Sportage ή Hyundai Tucson: ίδιος κινητήρας, τι αλλάζει;", desc: "Ίδιο υβριδικό, ίδιο μέγεθος. Η διαφορά είναι στην εγγύηση, στον χώρο και στην τιμή. Δες ποιο σου βγαίνει φθηνότερο.", icon: "car", category: "Συγκρίσεις", published: "2026-12-31", updated: "2026-12-31", minutes: 5 },
  { slug: "peugeot-2008-vs-vw-t-roc", title: "Peugeot 2008 ή VW T-Roc: αξίζουν τα 5.000 € διαφορά;", desc: "Γαλλικό ή γερμανικό μικρό SUV: τιμή, κατανάλωση, τέλη 0 € ή 83 €, πορτμπαγκάζ και ποιο σου ταιριάζει.", icon: "car", category: "Συγκρίσεις", published: "2027-01-07", updated: "2027-01-07", minutes: 5 },
  { slug: "toyota-yaris-vs-peugeot-208", title: "Toyota Yaris ή Peugeot 208: ποιο καίει λιγότερο;", desc: "Full hybrid ή mild hybrid; Η διαφορά στα καύσιμα φτάνει τα 500 € τον χρόνο. Τιμή, χώρος, τέλη και εγγύηση.", icon: "car", category: "Συγκρίσεις", published: "2027-01-14", updated: "2027-01-14", minutes: 5 },
  { slug: "dacia-sandero-vs-fiat-grande-panda", title: "Dacia Sandero ή Fiat Grande Panda: ποιο είναι το καλύτερο φθηνό;", desc: "Το φθηνότερο καινούργιο αυτοκίνητο απέναντι στο νέο Panda: τιμή, υγραέριο ή hybrid, αυτόματο, τέλη και χώρος.", icon: "car", category: "Συγκρίσεις", published: "2027-01-21", updated: "2027-01-21", minutes: 5 },
  { slug: "byd-atto-3-vs-tesla-model-y", title: "BYD Atto 3 ή Tesla Model Y: πόσο κοστίζουν τον χρόνο;", desc: "Δύο ηλεκτρικά SUV: τιμή, φόρτιση στο σπίτι, 0 € τέλη, χώρος, μπαταρία και εγγύηση.", icon: "car", category: "Συγκρίσεις", published: "2027-01-28", updated: "2027-01-28", minutes: 5 },
  { slug: "mg-zs-vs-toyota-c-hr", title: "MG ZS ή Toyota C-HR: φθηνό κινέζικο ή σιγουριά;", desc: "Δύο full hybrid SUV με 5.000 € διαφορά: τιμή, ίπποι, χώρος, εγγύηση και μεταπωλητική αξία.", icon: "car", category: "Συγκρίσεις", published: "2027-02-04", updated: "2027-02-04", minutes: 5 },
  { slug: "citroen-e-c3-vs-dacia-spring", title: "Citroën ë-C3 ή Dacia Spring: τα φθηνότερα ηλεκτρικά", desc: "Τιμή, επιδότηση, κόστος φόρτισης, αυτονομία και χώρος στα δύο πιο φθηνά ηλεκτρικά αυτοκίνητα.", icon: "car", category: "Συγκρίσεις", published: "2027-02-11", updated: "2027-02-11", minutes: 5 },
  { slug: "farmakeio-aftokinitou-2027", title: "Φαρμακείο αυτοκινήτου 2027: τι πρέπει να έχει", desc: "Υποχρεωτικό από 1/1/2027: τα 16 είδη, τι κουτί χρειάζεσαι, κάθε πότε το ανανεώνεις και το πρόστιμο.", icon: "medkit", category: "Προθεσμίες", published: "2026-12-23", updated: "2026-12-23", minutes: 4 },
  { slug: "taxidi-giortes", title: "Ταξίδι για τις γιορτές: τι ελέγχεις στο αυτοκίνητο", desc: "Χαρτιά, λάστιχα, αλυσίδες, μπαταρία και πορτμπαγκάζ. Τι ελέγχεις σε 15 λεπτά πριν φύγεις και τι πρόστιμα γλιτώνεις.", icon: "car", category: "Συντήρηση", published: "2026-12-13", updated: "2026-12-13", minutes: 4 },
  { slug: "teli-kykloforias-2027", title: "Τέλη κυκλοφορίας 2027", desc: "Η προθεσμία έληξε στις 31/12/2026: πόσα πληρώνεις τώρα με την προσαύξηση, πώς πληρώνεις από το myCAR. Με υπολογιστή.", icon: "receipt", category: "Προθεσμίες", published: "2026-12-09", updated: "2027-01-01", minutes: 5 },
];

/** Topics not written yet. Remove a topic when its guide is added to GUIDES. */
export const UPCOMING: { title: string; category: Guide["category"]; icon: IconName }[] = [
  { title: "Νέος ΚΟΚ: τα πρόστιμα που πρέπει να ξέρεις", category: "Κόστη", icon: "receipt" },
  { title: "Ταξίδι με παιδιά: παιδικά καθίσματα και κανόνες", category: "Προθεσμίες", icon: "users" },
  { title: "Πλύσιμο και κέρωμα: κάθε πότε και πώς", category: "Συντήρηση", icon: "drop" },
];

/** «Σύντομα» on the index: written guides scheduled for later (title only, no link), then the topics above. Call at request time. */
export const comingSoon = () => [
  ...GUIDES.filter((g) => !isLive(g) && g.category !== "Συγκρίσεις").sort((a, b) => a.published.localeCompare(b.published)).map((g) => ({ title: g.title, category: g.category, icon: g.icon })),
  ...UPCOMING,
];

/** Today in Athens as YYYY-MM-DD. A guide with a later `published` date is scheduled: hidden everywhere until that day. */
export function athensToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
export const isLive = (g: Guide) => g.published <= athensToday();
/** Published guides, newest first. Call it at request time (never at module level), so scheduled ones appear on their day. */
export const liveGuides = () => GUIDES.filter(isLive).sort((a, b) => b.published.localeCompare(a.published));

export const guide = (slug: string) => GUIDES.find((g) => g.slug === slug)!;
export const coverOf = (g: Guide) => `/chrisima/${g.slug}.jpg`;
/** Other guides, same category first. */
export const related = (g: Guide, n = 3) => liveGuides().filter((x) => x.slug !== g.slug).sort((a, b) => Number(b.category === g.category) - Number(a.category === g.category)).slice(0, n);

/** Official sources per guide (shown as «Επίσημες πηγές» at the end and as `citation` in the Article JSON-LD; helps search and AI answers).
 *  Only official home pages we know exist (deep links of aade.gr / gov.gr change often). Add one with every new guide that has them. */
const O = {
  aade: ["ΑΑΔΕ: myCAR, τέλη κυκλοφορίας και έλεγχος ανασφάλιστων", "https://www.aade.gr"],
  gov: ["gov.gr: οι υπηρεσίες για οχήματα και οδηγούς", "https://www.gov.gr"],
  yme: ["Υπουργείο Υποδομών και Μεταφορών: ΚΤΕΟ, ΚΟΚ, άδειες", "https://www.yme.gov.gr"],
  ypen: ["Υπουργείο Περιβάλλοντος και Ενέργειας: κάρτα καυσαερίων, ηλεκτροκίνηση", "https://www.ypen.gov.gr"],
  bog: ["Τράπεζα της Ελλάδος: εποπτεία ασφαλιστικών εταιρειών", "https://www.bankofgreece.gr"],
  eaee: ["Ένωση Ασφαλιστικών Εταιριών Ελλάδος: φιλικός διακανονισμός", "https://www.eaee.gr"],
  naodos: ["Νέα Αττική Οδός: e-PASS και τιμοκατάλογος", "https://www.naodos.gr"],
  aodos: ["Αττική Οδός", "https://www.aodos.gr"],
  eurlex: ["EUR-Lex: Κανονισμός (ΕΕ) 2023/1804 για τις υποδομές εναλλακτικών καυσίμων (AFIR)", "https://eur-lex.europa.eu"],
} satisfies Record<string, [string, string]>;
export const SOURCES: Record<string, [string, string][]> = {
  "teli-kykloforias-2027": [O.aade, O.gov],
  kteo: [O.yme, O.gov],
  "karta-kafsaerion": [O.ypen, O.yme],
  "ananeosi-asfaleias": [O.bog, O.eaee, O.aade],
  "troxaio-filiki-dilosi": [O.eaee, O.bog],
  "metavivasi-aftokinitou": [O.gov, O.aade, O.yme],
  "e-pass-attiki-odos": [O.naodos, O.aodos],
  "farmakeio-aftokinitou-2027": [O.yme, O.gov],
  "taxidi-giortes": [O.yme, O.gov],
  "lastixa-xeimona": [O.yme],
  "agora-metaxeirismenou": [O.gov, O.aade],
  "fortisi-ilektrikou-spiti": [O.ypen],
  "fortistes-pliromi-karta": [O.eurlex, O.ypen],
  "toyota-yaris-cross-vs-dacia-duster": [["Toyota Ελλάς: τιμοκατάλογος και εγγύηση", "https://www.toyota.gr"], ["Dacia Ελλάς: τιμοκατάλογος και εγγύηση", "https://www.dacia.gr"], O.aade],
  "kia-sportage-vs-hyundai-tucson": [["Kia Ελλάς: τιμοκατάλογος και εγγύηση", "https://www.kia.com/gr"], O.aade],
};
/** Author and publisher for the Article JSON-LD of every guide. */
export const ARTICLE_BY = {
  author: { "@type": "Organization", name: "Ομάδα Tutumu", url: "https://tutumu.gr/chrisima" },
  publisher: { "@type": "Organization", name: "Tutumu", url: "https://tutumu.gr", logo: { "@type": "ImageObject", url: "https://tutumu.gr/icon.png" } },
};
