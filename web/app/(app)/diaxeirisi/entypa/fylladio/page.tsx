/* eslint-disable @next/next/no-img-element -- print page: plain images print at their real size */
import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { qrSvg, FLYER_LINK } from "@/lib/qr";
import Icon, { type IconName } from "@/components/Icon";
import PrintButton from "@/components/PrintButton";
import "../print.css";

export const metadata: Metadata = { title: "Φυλλάδιο για επιχειρήσεις", robots: { index: false } };

// A5 flyer for garages (two sides). Print or «Αποθήκευση ως PDF» from the browser; the QR points to /f
// (→ /gia-epixeiriseis with utm_source=flyer, utm_medium=print: channel «Έντυπα / QR»).
// Keep every line true to the app (owner, 30/12/2026): reminders for service and KTEO come from Tutumu, not from
// the business; the business gets the customer back because its job is in the customer's service book.
const WINS: [IconName, string, string][] = [
  ["cal", "Ημερολόγιο ραντεβού", "Τα αιτήματα των οδηγών και τα δικά σας ραντεβού σε ένα ημερολόγιο. Εγκρίνετε ή αλλάζετε ώρα με ένα πάτημα."],
  ["bell", "Ο πελάτης ενημερώνεται αυτόματα", "Υπενθύμιση την προηγούμενη μέρα και μήνυμα όταν το αυτοκίνητο είναι έτοιμο για παραλαβή. Χωρίς τηλέφωνα από εσάς."],
  ["users", "Πελατολόγιο με ιστορικό", "Κάθε πελάτης με το αυτοκίνητο και τις εργασίες του. Βλέπετε ποιος πλησιάζει service, ΚΤΕΟ ή ελαστικά."],
  ["store", "Σελίδα στον κατάλογο", "Υπηρεσίες, ωράριο, φωτογραφίες, προσφορές και κριτικές μόνο από πελάτες που εξυπηρετήσατε."],
];
const STEPS = [
  "Προσκαλείτε τον πελάτη από το κινητό (Viber, WhatsApp, SMS ή QR στον πάγκο). Γράφεται δωρεάν με το όνομά σας.",
  "Βάζετε ραντεβού ή εργασία σε 30 δευτερόλεπτα. Ο πελάτης παίρνει υπενθύμιση και μήνυμα όταν το αυτοκίνητο είναι έτοιμο.",
  "Το Tutumu του θυμίζει το επόμενο service και το ΚΤΕΟ. Στο βιβλίο service του φαίνεται ότι την εργασία την κάνατε εσείς, οπότε ξέρει πού να ξανάρθει.",
];
const FREE = ["Σελίδα στον κατάλογο", "Ημερολόγιο και ραντεβού online", "Πελατολόγιο και βιβλίο service", "Υπενθύμιση ραντεβού", "Προσφορές ανά μάρκα", "Επιβεβαιωμένες κριτικές", "Ειδοποίηση για νέο αίτημα", "Στατιστικά προβολών"];

export default async function Page() {
  await requireRole("admin");
  const qr = await qrSvg(FLYER_LINK);
  return (
    <div className="pr-root">
      <style>{"@page{size:148mm 210mm;margin:0}"}</style>
      <div className="pr-bar">
        <BackLink href="/diaxeirisi" label="Πίνακας" />
        <h1>Φυλλάδιο για επιχειρήσεις (A5)</h1>
        <p className="meta">Δύο όψεις. Πάτα «Εκτύπωση / PDF», διάλεξε «Αποθήκευση ως PDF», μέγεθος A5 και χωρίς περιθώρια, και στείλε το αρχείο στο τυπογραφείο. Το QR ανοίγει τη σελίδα «Για επιχειρήσεις» και μετράει στο κανάλι «Έντυπα / QR» (πηγή flyer).</p>
        <PrintButton />
      </div>

      <section className="pr-a5 fl-front">
        <header className="fl-band">
          <span className="fl-logo"><img src="/logo-mark.png" alt="" />tutumu</span>
          <small>Για συνεργεία και επιχειρήσεις αυτοκινήτου</small>
        </header>
        <div className="fl-body">
          <h2>Ραντεβού και πελάτες, <em>οργανωμένα</em> σε ένα σημείο</h2>
          <p className="fl-lead">Ο πελάτης σας έχει δωρεάν στο κινητό το βιβλίο service με τις εργασίες που του κάνατε, και το Tutumu του θυμίζει πότε θέλει το επόμενο service και ΚΤΕΟ. Έτσι ξαναγυρίζει σε εσάς.</p>
          <ul className="fl-wins">{WINS.map(([ic, t, d]) => <li key={t}><span className="fl-ic"><Icon n={ic} s={20} /></span><span><b>{t}</b>{d}</span></li>)}</ul>
          <p className="fl-pill">Δωρεάν · Χωρίς κάρτα · Εγγραφή σε 2 λεπτά</p>
          <div className="fl-qr">
            <span className="fl-code" dangerouslySetInnerHTML={{ __html: qr }} />
            <span><b>Σκανάρετε με την κάμερα του κινητού</b>και δείτε πώς δουλεύει<i>tutumu.gr/f</i></span>
          </div>
        </div>
      </section>

      <section className="pr-a5 fl-back">
        <div className="fl-body">
          <h2>Πώς δουλεύει</h2>
          <ol className="fl-steps">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
          <div className="fl-shots">
            <figure><img src="/screens/biz-dash.webp" alt="" /><figcaption>Ο πίνακας της επιχείρησης</figcaption></figure>
            <figure><img src="/screens/biz-customers.webp" alt="" /><figcaption>Οι πελάτες σας με το ιστορικό τους</figcaption></figure>
          </div>
          <div className="fl-free"><b>Δωρεάν για εσάς</b><ul>{FREE.map((f) => <li key={f}><Icon n="check" s={14} /> {f}</li>)}</ul></div>
          <p className="fl-help">Θέλετε να τη στήσουμε μαζί σας; Περνάμε από το συνεργείο, 10 λεπτά.</p>
          <p className="fl-contact"><span>hello@tutumu.gr</span><span>tutumu.gr/gia-epixeiriseis</span></p>
          <p className="fl-write">Επικοινωνία: ______________________________</p>
        </div>
      </section>
    </div>
  );
}
