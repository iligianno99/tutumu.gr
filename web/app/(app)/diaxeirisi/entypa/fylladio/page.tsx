/* eslint-disable @next/next/no-img-element -- print page: plain images print at their real size */
import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { qrSvg, FLYER_LINK } from "@/lib/qr";
import Icon, { type IconName } from "@/components/Icon";
import PrintButton from "@/components/PrintButton";
import "../print.css";

export const metadata: Metadata = { title: "Φυλλάδιο για επιχειρήσεις", robots: { index: false } };

// A5 flyer for garages (two sides). Print or «Αποθήκευση ως PDF» from the browser; the QR points to /f
// (→ /gia-epixeiriseis with utm_source=flyer, utm_medium=print: channel «Έντυπα / QR»).
const WINS: [IconName, string, string][] = [
  ["users", "Πελάτες που επιστρέφουν", "Υπενθυμίσεις για service, λάδια και ΚΤΕΟ φέρνουν τον πελάτη πίσω σε εσάς, όχι στο διπλανό."],
  ["cal", "Ραντεβού online", "Οι οδηγοί της περιοχής κλείνουν ώρα από τη σελίδα σας και εσείς εγκρίνετε."],
  ["store", "Σελίδα στον κατάλογο", "Υπηρεσίες, ωράριο, φωτογραφίες και κριτικές μόνο από πραγματικούς πελάτες."],
];
const STEPS = [
  "Τελειώνετε μια εργασία και την καταγράφετε από το κινητό, σε 30 δευτερόλεπτα.",
  "Ο πελάτης τη βλέπει στο βιβλίο service του και παίρνει υπενθύμιση όταν πλησιάζει το επόμενο service ή το ΚΤΕΟ.",
  "Ξαναέρχεται σε εσάς: σας καλεί ή κλείνει ραντεβού με ένα πάτημα.",
];
const FREE = ["Σελίδα στον κατάλογο", "Ραντεβού online", "Πελατολόγιο και βιβλίο service", "Επιβεβαιωμένες κριτικές", "Στατιστικά προβολών"];

export default async function Page() {
  await requireRole("admin");
  const qr = await qrSvg(FLYER_LINK);
  return (
    <div className="pr-root">
      <style>{"@page{size:148mm 210mm;margin:0}"}</style>
      <div className="pr-bar">
        <Link href="/diaxeirisi" className="back"><Icon n="back" s={18} /> Πίνακας</Link>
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
          <h2>Οι πελάτες σας <em>ξαναγυρίζουν</em> σε εσάς</h2>
          <p className="fl-lead">Καταγράφετε την εργασία σε 30 δευτερόλεπτα. Ο πελάτης έχει το βιβλίο service στο κινητό και παίρνει υπενθύμιση για το επόμενο service και το ΚΤΕΟ, με το όνομά σας.</p>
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
            <figure><img src="/screens/app-inbox.webp" alt="" /><figcaption>Η υπενθύμιση στον πελάτη</figcaption></figure>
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
