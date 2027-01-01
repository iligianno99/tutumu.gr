import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { SITE } from "@/lib/site";
import { qrSvg } from "@/lib/qr";
import { fmtDate } from "@/lib/cars";
import { athens } from "@/lib/bookings";
import { BIZ_STEPS, DRIVER_STEPS, bizLink, signupLink, nextStep, type Referrals } from "@/lib/referrals";
import Icon from "@/components/Icon";
import CopyLink from "@/components/CopyLink";
import ShareButtons from "@/components/ShareButtons";
import QrFull from "@/components/QrFull";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Συστάσεις", robots: { index: false } };

export default async function Page() {
  const me = await requireRole("business");
  const data = await getMyBusiness(me.id);
  if (!data) redirect("/epixeirisi");
  const { data: raw } = await (await createClient()).rpc("my_referrals");
  const r = raw as Referrals | null;
  if (!r) redirect("/epixeirisi");
  const dl = signupLink(SITE, r.code), bl = bizLink(SITE, r.code);
  const qr = await qrSvg(dl);
  const nd = nextStep(r.drivers12, DRIVER_STEPS), nb = nextStep(r.biz12, BIZ_STEPS);

  return (
    <>
      <BackLink href="/epixeirisi" label="Πίνακας" />
      <h1>Συστάσεις</h1>
      <p className="lead">Στείλε το link σου με WhatsApp ή Viber, ή βάλε το QR στον πάγκο. Μοιράσου το Tutumu με τους πελάτες σου και με άλλες επιχειρήσεις. Μετράμε όσους έρχονται από εσένα. Όταν ξεκινήσουν οι συνδρομές, γίνονται έκπτωση στο ετήσιο Pro.</p>

      <div className="ref-sum">
        <div className="ref-n"><Icon n="car" s={22} /><b>{r.drivers12}</b><span>οδηγοί τους τελευταίους 12 μήνες</span>{nd && <small>άλλοι {nd - r.drivers12} για το επόμενο σκαλί</small>}</div>
        <div className="ref-n"><Icon n="store" s={22} /><b>{r.biz12}</b><span>επιχειρήσεις τους τελευταίους 12 μήνες</span>{nb && <small>άλλες {nb - r.biz12} για το επόμενο σκαλί</small>}</div>
      </div>
      {r.drivers_wait > 0 && <p className="meta"><Icon n="info" s={15} /> Άλλοι {r.drivers_wait} οδηγοί γράφτηκαν από εσένα αλλά δεν έχουν βάλει ακόμα αυτοκίνητο. Μετράνε μόλις το βάλουν.</p>}

      <section className="c-sec">
        <h2><Icon n="car" s={20} /> Για τους πελάτες σου (οδηγούς)</h2>
        <p className="meta">Στείλε το link ή δείξε το QR. Ο πελάτης φτιάχνει δωρεάν λογαριασμό στο Tutumu και η εγγραφή του μετράει ως δική σου σύσταση.</p>
        <ShareButtons url={dl} text={`👋 Γεια! Σου προτείνω το Tutumu, δωρεάν βιβλίο service για το αυτοκίνητό σου: λήξεις ΚΤΕΟ, ασφάλειας και service σε ένα μέρος, με υπενθύμιση.`} />
        <CopyLink url={dl} label="Link για οδηγούς" />
        <QrFull svg={qr} title={`Σκάναρε και κράτα δωρεάν το βιβλίο service του αυτοκινήτου σου · ${data.biz.name}`} />
        <ul className="ref-why">
          <li><Icon n="bell" s={18} /><span><b>Παίρνει υπενθυμίσεις</b> πριν λήξουν το ΚΤΕΟ, η ασφάλεια και το service.</span></li>
          <li><Icon n="cal" s={18} /><span><b>Βλέπει τη σελίδα σου</b> και τις υπηρεσίες σου στο Tutumu.</span></li>
          <li><Icon n="star" s={18} /><span><b>Μετράει στις συστάσεις σου</b> για έκπτωση στο Pro.</span></li>
        </ul>
        <p className="meta"><Icon n="info" s={15} /> Βάλε το QR στον πάγκο ή κράτα το με στιγμιότυπο. Μετράνε και οι προσκλήσεις που στέλνεις όταν καταχωρείς πελάτη.</p>
      </section>

      <section className="c-sec">
        <h2><Icon n="store" s={20} /> Για άλλες επιχειρήσεις</h2>
        <p className="meta">Ξέρεις συνεργείο, φανοποιείο ή πλυντήριο που θα ήθελε ραντεβού online; Στείλε του αυτό το link. Η επιχείρηση μετράει μόλις εγκριθεί η σελίδα της.</p>
        <ShareButtons url={bl} text={`👋 Γεια! Χρησιμοποιώ το Tutumu για τα ραντεβού και τους πελάτες του ${data.biz.name}. Είναι δωρεάν: σελίδα στον κατάλογο, ραντεβού online, ημερολόγιο και ιστορικό πελατών. Δες το εδώ:`} />
        <CopyLink url={bl} label="Link για επιχειρήσεις" />
        {r.biz_list.length > 0 && (
          <ul className="ref-list">{r.biz_list.map((b, i) => (
            <li key={i}><Icon n={b.counted ? "check" : "clock"} s={16} /> <b>{b.name}</b> <span className="meta">{fmtDate(athens(b.at).ymd)} · {b.counted ? "μετράει" : "περιμένει έγκριση"}</span></li>
          ))}</ul>
        )}
      </section>

      <section className="c-sec">
        <h2><Icon n="info" s={20} /> Τι μετράει</h2>
        <ul className="ical-list">
          <li><Icon n="car" s={18} /><span><b>Οδηγός:</b> γράφτηκε από το link, το QR ή την πρόσκλησή σου και έβαλε αυτοκίνητο με πινακίδα. Κάθε πινακίδα μετράει μία φορά σε όλο το Tutumu.</span></li>
          <li><Icon n="store" s={18} /><span><b>Επιχείρηση:</b> γράφτηκε από το link σου και εγκρίθηκε η σελίδα της.</span></li>
          <li><Icon n="shield" s={18} /><span><b>Δεν μετράνε:</b> ο δικός σου λογαριασμός, λογαριασμοί με το κινητό ή τη διεύθυνση της επιχείρησής σου. Ελέγχουμε τις εγγραφές πριν από κάθε έκπτωση.</span></li>
          <li><Icon n="history" s={18} /><span><b>Πότε μετράει:</b> πιστώνεται στην πρώτη επίσκεψη από σύσταση, μέσα σε 30 μέρες πριν την εγγραφή.</span></li>
        </ul>
      </section>
    </>
  );
}
