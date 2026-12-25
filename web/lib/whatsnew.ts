// «Τι νέο υπάρχει»: one entry per new feature, newest first, per audience. Shown on /ti-neo; the newest date drives
// the «Νέο» card on the garage home and the business dashboard (components/NewsCard). Add an entry with each feature.
import type { IconName } from "@/components/Icon";

export type NewsAudience = "owner" | "business";
export type News = {
  d: string; who: NewsAudience; ic: IconName; t: string; text: string; pts: string[];
  /** Where the button goes; `{car}` is replaced by the driver's first car (no car: /garage/new). */
  href: string; cta: string;
};

export const NEWS: News[] = [
  { d: "2026-12-24", who: "owner", ic: "parking", t: "Πού πάρκαρα", text: "Πατάς «Πάρκαρα εδώ» και το Tutumu κρατά το σημείο. Μετά βρίσκεις το αυτοκίνητο με ένα πάτημα.",
    pts: ["Σημείο στον χάρτη, με σημείωση και φωτογραφία", "Χρόνος στάθμευσης με ειδοποίηση πριν λήξει", "Οδηγίες με τα πόδια ως το αυτοκίνητο", "Το βλέπεις μόνο εσύ και σβήνεται με «Έφυγα»"],
    href: "/garage/parkarisma?car={car}", cta: "Πάρκαρα εδώ" },
  { d: "2026-12-24", who: "owner", ic: "fuel", t: "Καύσιμα και φορτίσεις", text: "Γράφεις κάθε φορά που βάζεις καύσιμα (ή φορτίζεις, στα ηλεκτρικά) σε δύο πεδία και βλέπεις πόσα δίνεις και πόσο καίει.",
    pts: ["Πόσα δίνεις τον μήνα και τον χρόνο", "Λίτρα (ή kWh) και ευρώ ανά 100 km", "Τα χιλιόμετρα ενημερώνονται και στο αυτοκίνητο"],
    href: "/garage/{car}/kafsima", cta: "Άνοιξε τα καύσιμα" },
  { d: "2026-12-24", who: "owner", ic: "book", t: "Εργασίες: εσύ αποφασίζεις", text: "Όταν γράφεις μια εργασία, βλέπεις ποιες ημερομηνίες του αυτοκινήτου θα αλλάξουν και κρατάς όποια θέλεις.",
    pts: ["«Θα αλλάξει» ή «Δεν αλλάζει», με ένα τικ", "Ίδιο και όταν την εργασία τη γράφει το συνεργείο", "Επεξεργασία και διαγραφή από ένα απλό παράθυρο"],
    href: "/garage/{car}?nea=1#vivlio", cta: "Γράψε εργασία" },
  { d: "2026-12-23", who: "owner", ic: "cal", t: "Ημερομηνίες με ένα πάτημα", text: "Πατάς μια ημερομηνία (ΚΤΕΟ, ασφάλεια, τέλη…) και ανοίγει παράθυρο με όλα όσα χρειάζεσαι.",
    pts: ["Αλλάζεις ή αφαιρείς τη λήξη χωρίς να φύγεις από τη σελίδα", "Βλέπεις πότε θα σου θυμίσουμε", "Οι υπενθυμίσεις ακολουθούν πάντα τη νέα ημερομηνία"],
    href: "/garage/{car}#lixeis", cta: "Δες τις ημερομηνίες" },
  { d: "2026-12-23", who: "owner", ic: "cal", t: "Το ραντεβού στο ημερολόγιό σου", text: "Στα επόμενα ραντεβού σου πατάς «Πρόσθεσε στο ημερολόγιο» και μπαίνει στο Google, Apple ή Outlook.",
    pts: ["Ένα πάτημα, χωρίς σύνδεση λογαριασμών", "Δουλεύει σε κάθε κινητό"], href: "/rantevou", cta: "Τα ραντεβού μου" },
  { d: "2026-12-24", who: "business", ic: "book", t: "Ημερομηνίες του πελάτη στην εργασία", text: "Όταν ολοκληρώνεις ραντεβού ή γράφεις εργασία, βλέπεις ποιες ημερομηνίες του αυτοκινήτου του πελάτη θα αλλάξουν.",
    pts: ["«Θα αλλάξει» ή «Δεν αλλάζει», με ένα τικ", "Ο πελάτης παίρνει σωστές υπενθυμίσεις και ξαναέρχεται σε εσένα"], href: "/epixeirisi/rantevou", cta: "Τα ραντεβού μου" },
  { d: "2026-12-23", who: "business", ic: "cal", t: "Τα ραντεβού στο ημερολόγιο του κινητού", text: "Συνδέεις μία φορά το Google, Apple ή Outlook ημερολόγιο και τα ραντεβού εμφανίζονται εκεί μόνα τους.",
    pts: ["Ενημερώνεται αυτόματα", "Οδηγίες βήμα βήμα"], href: "/epixeirisi/rantevou/imerologio", cta: "Σύνδεσε το ημερολόγιο" },
];

export const newsFor = (who: NewsAudience) => NEWS.filter((n) => n.who === who).sort((a, b) => b.d.localeCompare(a.d));
export const latestNews = (who: NewsAudience) => newsFor(who)[0]?.d ?? "";
export const NEWS_KEY = "tt_news_seen";
