// Ready messages for posting and sending by hand (Facebook groups, DMs, LinkedIn…), with the right UTM link.
// Shown in admin → Μηνύματα → «Έτοιμα κείμενα» (minimata/Outreach.tsx): pick message and channel, copy.
// UTM rules live in docs/marketing.md; keep the drivers' text as the owner wrote it.
// Owner's rule: every message opens with «👋 Γεια!» (never «Γεια σας», «Γεια σου» or «Καλησπέρα»).
import { SITE } from "@/lib/site";

export type Channel = { k: string; label: string; source: string; medium: string; one: boolean; camp: string };
// one = written to one person (εσύ) or to many (εσείς).
export const CHANNELS: Channel[] = [
  { k: "fb-group", label: "Facebook group", source: "facebook", medium: "group", one: false, camp: "fb-omades" },
  { k: "fb-post", label: "Facebook post", source: "facebook", medium: "social", one: false, camp: "fb-post" },
  { k: "fb-dm", label: "Messenger", source: "facebook", medium: "dm", one: true, camp: "fb-dm" },
  { k: "ig-dm", label: "Instagram DM", source: "instagram", medium: "dm", one: true, camp: "ig-dm" },
  { k: "li-dm", label: "LinkedIn μήνυμα", source: "linkedin", medium: "dm", one: true, camp: "li-dm" },
  { k: "li-post", label: "LinkedIn post", source: "linkedin", medium: "social", one: false, camp: "li-post" },
  { k: "viber", label: "Viber", source: "viber", medium: "dm", one: true, camp: "viber" },
  { k: "whatsapp", label: "WhatsApp", source: "whatsapp", medium: "dm", one: true, camp: "whatsapp" },
  { k: "sms", label: "SMS", source: "sms", medium: "dm", one: true, camp: "sms" },
  { k: "email", label: "Email", source: "email", medium: "email", one: true, camp: "email" },
];

export type Msg = {
  k: string; title: string; who: string; page: "/" | "/gia-epixeiriseis" | "guide";
  // Texts for many people and for one person; {link} becomes the tagged link, {τίτλος}/{περιγραφή} the guide's.
  many: string; one: string;
  camp: (c: Channel, guide?: string, bizType?: string) => string;
  biz?: boolean; // the business intro: texts per business type (BIZ_PITCH)
};

export const MESSAGES: Msg[] = [
  {
    k: "odigoi", title: "Γνωριμία με το Tutumu", who: "Οδηγοί", page: "/",
    many: `👋 Γεια! Είμαι ο Ηλίας και έφτιαξα το Tutumu 🚗
Είναι μια δωρεάν εφαρμογή που σου θυμίζει πότε λήγει το ΚΤΕΟ, η ασφάλεια, τα τέλη και πότε θέλει service το αυτοκίνητο.
Κρατάς και όλες τις εργασίες του αυτοκινήτου σε ένα σημείο, στο κινητό σου.
Βρίσκεις και αξιόπιστα συνεργεία και επιχειρήσεις με αληθινές κριτικές, μόνο από οδηγούς που έκαναν εκεί εργασία, και κλείνεις ραντεβού online.
Ανοίγει από τον browser, δεν κατεβάζεις τίποτα.
👉 {link}

Είναι ακόμα στην αρχή, οπότε αν το δοκιμάσετε, θα χαρώ πολύ να μου πείτε τη γνώμη σας 🙏`,
    one: `👋 Γεια! Είμαι ο Ηλίας και έφτιαξα το Tutumu 🚗
Είναι μια δωρεάν εφαρμογή που σου θυμίζει πότε λήγει το ΚΤΕΟ, η ασφάλεια, τα τέλη και πότε θέλει service το αυτοκίνητο.
Κρατάς και όλες τις εργασίες του αυτοκινήτου σε ένα σημείο, στο κινητό σου.
Βρίσκεις και αξιόπιστα συνεργεία και επιχειρήσεις με αληθινές κριτικές, μόνο από οδηγούς που έκαναν εκεί εργασία, και κλείνεις ραντεβού online.
Ανοίγει από τον browser, δεν κατεβάζεις τίποτα.
👉 {link}

Είναι ακόμα στην αρχή, οπότε αν το δοκιμάσεις, θα χαρώ πολύ να μου πεις τη γνώμη σου 🙏`,
    camp: (c) => c.camp,
  },
  {
    k: "epixeiriseis", title: "Γνωριμία για επιχειρήσεις", who: "Συνεργεία και επιχειρήσεις", page: "/gia-epixeiriseis", biz: true,
    many: "", one: "", // built by bizText() for the chosen business type
    camp: (c, _g, t) => (c.k === "ig-dm" ? "biz-dm" : `biz-${c.camp}`) + (t && t !== "geniko" ? `-${t}` : ""),
  },
  {
    k: "odigos", title: "Κοινοποίηση οδηγού «Χρήσιμα»", who: "Οδηγοί", page: "guide",
    many: `📌 {τίτλος}
{περιγραφή}
👉 {link}`,
    one: `Δες αυτό, μπορεί να σου φανεί χρήσιμο 🚗
📌 {τίτλος}
{περιγραφή}
👉 {link}`,
    camp: (_c, guide) => guide ?? "chrisima",
  },
];

// Business intro per type: «Γενικό» for every kind, the others speak only about what that business does.
// Every promise must be true of the app today (see the business landing page and CLAUDE.md).
export type BizPitch = { k: string; label: string; who: string; gains: string[] };
const BOOK = "Ραντεβού online, χωρίς τηλέφωνα την ώρα που δουλεύετε. Τα εγκρίνετε με ένα πάτημα και τα βλέπετε σε ημερολόγιο";
const BOOK_REMIND = "Ο πελάτης παίρνει υπενθύμιση την προηγούμενη μέρα, οπότε χάνονται λιγότερα ραντεβού";
const REVIEWS = "Κριτικές μόνο από πελάτες που εξυπηρετήσατε πραγματικά";
const BOOKLOG = "Κάθε εργασία μένει στο βιβλίο service του πελάτη με το όνομά σας, κι έτσι ξαναγυρίζει σε εσάς";
const PHOTOS = "Σελίδα με φωτογραφίες από τη δουλειά σας, για να βλέπει ο οδηγός τι κάνετε πριν έρθει";
const OFFERS = "Προσφορές που βλέπουν μόνο οι οδηγοί με τη μάρκα αυτοκινήτου που θέλετε";
export const BIZ_PITCH: BizPitch[] = [
  { k: "geniko", label: "Γενικό (όλοι)", who: "συνεργεία, ελαστικά, πλυντήρια, ηλεκτρολογεία και detailing",
    gains: ["Δωρεάν σελίδα στον κατάλογο, για να σας βρίσκουν οδηγοί της περιοχής σας", BOOK, BOOK_REMIND, BOOKLOG, REVIEWS] },
  { k: "synergeio", label: "Συνεργεία", who: "συνεργεία",
    gains: [BOOKLOG, "Ο οδηγός βλέπει στο κινητό πότε θέλει το επόμενο service, με ημερομηνία και χιλιόμετρα, και ποιος του έκανε το προηγούμενο",
      BOOK, BOOK_REMIND, OFFERS, REVIEWS] },
  { k: "ilektrologeio", label: "Ηλεκτρολογεία", who: "ηλεκτρολογεία αυτοκινήτων",
    gains: ["Δωρεάν σελίδα στον κατάλογο, για να σας βρίσκει όποιος ψάχνει ηλεκτρολόγο στην περιοχή σας", BOOK, BOOKLOG, OFFERS, REVIEWS] },
  { k: "elastika", label: "Ελαστικά", who: "καταστήματα ελαστικών",
    gains: ["Ραντεβού για αλλαγή ελαστικών σε ώρα ή σε ζώνες (π.χ. πρωί/απόγευμα), με όσα αυτοκίνητα χωράτε κάθε φορά, για να μη γεμίζει ουρά",
      "Τα βλέπετε όλα σε ημερολόγιο και τα εγκρίνετε με ένα πάτημα", "Προσφορές σε ελαστικά που βλέπουν οι οδηγοί στο κινητό τους", BOOKLOG, REVIEWS] },
  { k: "fanopoieio", label: "Φανοποιεία", who: "φανοποιεία",
    gains: [PHOTOS, "Ραντεβού για εκτίμηση ζημιάς online, χωρίς τηλέφωνα την ώρα που δουλεύετε", BOOKLOG, REVIEWS] },
  { k: "detailing", label: "Detailing", who: "detailing",
    gains: [PHOTOS, "Τα πακέτα σας ως υπηρεσίες, και ο πελάτης κλείνει ραντεβού μόνος του σε ώρα που σας βολεύει",
      "Αν πηγαίνετε εσείς στον πελάτη, σας δίνει τη διεύθυνση με link για τον χάρτη", BOOK_REMIND, REVIEWS, OFFERS] },
  { k: "plyntirio", label: "Πλυντήρια", who: "πλυντήρια αυτοκινήτων",
    gains: ["Ραντεβού σε ζώνες ώρας με όσα αυτοκίνητα χωράτε κάθε φορά, για λιγότερη αναμονή", "Τα βλέπετε όλα σε ημερολόγιο και τα εγκρίνετε με ένα πάτημα",
      "Δωρεάν σελίδα στον κατάλογο, για να σας βρίσκουν οδηγοί της περιοχής σας", OFFERS, REVIEWS] },
  { k: "ichosystimata", label: "Ηχοσυστήματα", who: "καταστήματα ηχοσυστημάτων αυτοκινήτου",
    gains: [PHOTOS, "Προσφορές για συγκεκριμένες μάρκες αυτοκινήτων, που βλέπουν μόνο οι οδηγοί με αυτή τη μάρκα", BOOK, BOOKLOG, REVIEWS] },
  { k: "enoikiasi", label: "Ενοικίαση αυτοκινήτων", who: "εταιρείες ενοικίασης αυτοκινήτων",
    gains: ["Δωρεάν σελίδα στον κατάλογο με τα αυτοκίνητα και τις τιμές σας, για να σας βρίσκουν οδηγοί της περιοχής σας", "Κρατήσεις online σε ημερολόγιο, που εγκρίνετε με ένα πάτημα", OFFERS, REVIEWS] },
];
export function bizText(k: string, one: boolean) {
  const p = BIZ_PITCH.find((x) => x.k === k) ?? BIZ_PITCH[0];
  return `👋 Γεια! Είμαι ο Ηλίας και έφτιαξα το Tutumu, μια δωρεάν εφαρμογή για ${p.who} 🚗

Τι κερδίζετε:
${p.gains.map((g) => `✅ ${g}`).join("\n")}

👉 {link}

Η εγγραφή είναι δωρεάν και θέλει 2 λεπτά. ${one ? "Αν θέλετε, σας βοηθάω να τη στήσουμε μαζί. Ό,τι χρειαστείτε, εδώ είμαι! 🙂" : "Αν θέλετε βοήθεια να τη στήσετε, εδώ είμαι! 🙂"}`;
}

export const cleanCamp = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

export function utmLink(path: string, c: Channel, campaign: string) {
  const q = new URLSearchParams({ utm_source: c.source, utm_medium: c.medium, utm_campaign: cleanCamp(campaign) || c.camp });
  return `${SITE}${path}?${q.toString()}`;
}
