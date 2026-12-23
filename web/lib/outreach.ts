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
  camp: (c: Channel, guide?: string) => string;
};

export const MESSAGES: Msg[] = [
  {
    k: "odigoi", title: "Γνωριμία με το Tutumu", who: "Οδηγοί", page: "/",
    many: `👋 Γεια! Είμαι ο Ηλίας και έφτιαξα το Tutumu 🚗
Είναι μια δωρεάν εφαρμογή που σου θυμίζει πότε λήγει το ΚΤΕΟ, η ασφάλεια, τα τέλη και πότε θέλει service το αυτοκίνητο.
Κρατάς και όλες τις εργασίες του αυτοκινήτου σε ένα σημείο, στο κινητό σου.
Ανοίγει από τον browser, δεν κατεβάζεις τίποτα.
👉 {link}

Είναι ακόμα στην αρχή, οπότε αν το δοκιμάσετε, θα χαρώ πολύ να μου πείτε τη γνώμη σας 🙏`,
    one: `👋 Γεια! Είμαι ο Ηλίας και έφτιαξα το Tutumu 🚗
Είναι μια δωρεάν εφαρμογή που σου θυμίζει πότε λήγει το ΚΤΕΟ, η ασφάλεια, τα τέλη και πότε θέλει service το αυτοκίνητο.
Κρατάς και όλες τις εργασίες του αυτοκινήτου σε ένα σημείο, στο κινητό σου.
Ανοίγει από τον browser, δεν κατεβάζεις τίποτα.
👉 {link}

Είναι ακόμα στην αρχή, οπότε αν το δοκιμάσεις, θα χαρώ πολύ να μου πεις τη γνώμη σου 🙏`,
    camp: (c) => c.camp,
  },
  {
    k: "epixeiriseis", title: "Γνωριμία για επιχειρήσεις", who: "Συνεργεία και επιχειρήσεις", page: "/gia-epixeiriseis",
    many: `👋 Γεια! Είμαι ο Ηλίας και έφτιαξα το Tutumu, μια δωρεάν εφαρμογή για συνεργεία, ελαστικά, πλυντήρια, ηλεκτρολογεία και detailing 🚗

Τι κερδίζετε:
✅ Δωρεάν σελίδα στον κατάλογο, για να σας βρίσκουν οδηγοί της περιοχής σας
✅ Ραντεβού online, χωρίς τηλέφωνα την ώρα που δουλεύετε. Τα εγκρίνετε με ένα πάτημα και τα βλέπετε σε ημερολόγιο
✅ Ο πελάτης παίρνει υπενθύμιση την προηγούμενη μέρα, οπότε χάνονται λιγότερα ραντεβού
✅ Κάθε εργασία μένει στο βιβλίο service του πελάτη με το όνομά σας, κι έτσι ξαναγυρίζει σε εσάς
✅ Κριτικές μόνο από πελάτες που εξυπηρετήσατε πραγματικά

👉 {link}

Η εγγραφή είναι δωρεάν και θέλει 2 λεπτά. Αν θέλετε βοήθεια να τη στήσετε, εδώ είμαι! 🙂`,
    one: `👋 Γεια! Είμαι ο Ηλίας και έφτιαξα το Tutumu, μια δωρεάν εφαρμογή για συνεργεία, ελαστικά, πλυντήρια, ηλεκτρολογεία και detailing 🚗

Τι κερδίζετε:
✅ Δωρεάν σελίδα στον κατάλογο, για να σας βρίσκουν οδηγοί της περιοχής σας
✅ Ραντεβού online, χωρίς τηλέφωνα την ώρα που δουλεύετε. Τα εγκρίνετε με ένα πάτημα και τα βλέπετε σε ημερολόγιο
✅ Ο πελάτης παίρνει υπενθύμιση την προηγούμενη μέρα, οπότε χάνονται λιγότερα ραντεβού
✅ Κάθε εργασία μένει στο βιβλίο service του πελάτη με το όνομά σας, κι έτσι ξαναγυρίζει σε εσάς
✅ Κριτικές μόνο από πελάτες που εξυπηρετήσατε πραγματικά

👉 {link}

Η εγγραφή είναι δωρεάν και θέλει 2 λεπτά. Αν θέλετε, σας βοηθάω να τη στήσουμε μαζί. Ό,τι χρειαστείτε, εδώ είμαι! 🙂`,
    camp: (c) => (c.k === "ig-dm" ? "biz-dm" : `biz-${c.camp}`),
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

export const cleanCamp = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

export function utmLink(path: string, c: Channel, campaign: string) {
  const q = new URLSearchParams({ utm_source: c.source, utm_medium: c.medium, utm_campaign: cleanCamp(campaign) || c.camp });
  return `${SITE}${path}?${q.toString()}`;
}
