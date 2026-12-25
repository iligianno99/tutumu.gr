import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon, { type IconName } from "@/components/Icon";
import { energy } from "@/lib/fuel";
import "../../garage.css";

export const metadata: Metadata = { title: "Τι νέο υπάρχει", robots: { index: false } };

// «Τι νέο» for drivers: new features, each with a button that opens it on the driver's first car.
export default async function Page() {
  await requireRole("owner");
  const supabase = await createClient();
  const { data: cars } = await supabase.from("cars").select("id, fuel").order("created_at").limit(1);
  const car = cars?.[0];
  const e = energy(car?.fuel);
  const to = (p: string) => (car ? p : "/garage/new");
  const items: { ic: IconName; t: string; d: string; pts: string[]; href: string; cta: string }[] = [
    { ic: "parking", t: "Πού πάρκαρα", d: "Πατάς «Πάρκαρα εδώ» και το Tutumu κρατά το σημείο. Μετά βρίσκεις το αυτοκίνητο με ένα πάτημα.",
      pts: ["Σημείο στον χάρτη, με σημείωση και φωτογραφία", "Χρόνος στάθμευσης με ειδοποίηση πριν λήξει", "Οδηγίες με τα πόδια ως το αυτοκίνητο", "Το βλέπεις μόνο εσύ και σβήνεται με «Έφυγα»"],
      href: to(`/garage/parkarisma${car ? `?car=${car.id}` : ""}`), cta: "Πάρκαρα εδώ" },
    { ic: e.icon, t: e.ev ? "Φορτίσεις" : "Καύσιμα", d: e.ev ? "Γράφεις κάθε φόρτιση σε δύο πεδία και βλέπεις πόσα δίνεις και πόσο καταναλώνει." : "Γράφεις κάθε γέμισμα σε δύο πεδία και βλέπεις πόσα δίνεις και πόσο καίει.",
      pts: ["Πόσα δίνεις τον μήνα και τον χρόνο", e.ev ? "kWh και ευρώ ανά 100 km" : "Λίτρα και ευρώ ανά 100 km", "Τα χιλιόμετρα ενημερώνονται και στο αυτοκίνητο"],
      href: to(`/garage/${car?.id}/kafsima`), cta: e.tile },
    { ic: "cal", t: "Ημερομηνίες με ένα πάτημα", d: "Πατάς μια ημερομηνία (ΚΤΕΟ, ασφάλεια, τέλη…) και ανοίγει παράθυρο με όλα όσα χρειάζεσαι.",
      pts: ["Αλλάζεις ή αφαιρείς τη λήξη χωρίς να φύγεις από τη σελίδα", "Βλέπεις πότε θα σου θυμίσουμε", "Οι υπενθυμίσεις ακολουθούν πάντα τη νέα ημερομηνία"],
      href: to(`/garage/${car?.id}#lixeis`), cta: "Δες τις ημερομηνίες" },
    { ic: "book", t: "Εργασίες: εσύ αποφασίζεις", d: "Όταν γράφεις μια εργασία, βλέπεις ποιες ημερομηνίες του αυτοκινήτου θα αλλάξουν και κρατάς όποια θέλεις.",
      pts: ["«Θα αλλάξει» ή «Δεν αλλάζει», με ένα τικ", "Ίδιο και όταν την εργασία τη γράφει το συνεργείο", "Επεξεργασία και διαγραφή από ένα απλό παράθυρο"],
      href: to(`/garage/${car?.id}?nea=1#vivlio`), cta: "Γράψε εργασία" },
  ];
  return (
    <div className="narrow-f tn">
      <Link href="/garage" className="back"><Icon n="back" s={18} /> Γκαράζ</Link>
      <p className="tn-tag"><Icon n="spark" s={16} /> Νέα στο Tutumu</p>
      <h1>Τι νέο υπάρχει για το αυτοκίνητό σου</h1>
      <p className="meta">Μικρά εργαλεία για κάθε μέρα, όχι μόνο για τις λήξεις.</p>
      <ol className="tn-list">
        {items.map((it) => (
          <li key={it.t} className="panel">
            <div className="tn-h"><i><Icon n={it.ic} s={24} /></i><h2>{it.t}</h2></div>
            <p>{it.d}</p>
            <ul>{it.pts.map((p) => <li key={p}><Icon n="check" s={16} /> {p}</li>)}</ul>
            <Link className="btn yel full" href={it.href}>{car ? it.cta : "Πρόσθεσε αυτοκίνητο"} <Icon n="arrow" s={16} /></Link>
          </li>
        ))}
      </ol>
      <p className="meta tn-end">Έχεις ιδέα για κάτι που θα σε βοηθούσε; Γράψε μας στο hello@tutumu.gr.</p>
    </div>
  );
}
