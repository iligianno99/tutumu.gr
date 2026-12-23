// Revenue thresholds («Πότε ξεκινούν τα έσοδα» on /diaxeirisi/statistika; same list in Project management → Backlog,
// «Έσοδα · Όρια έναρξης»). Live numbers come from admin_revenue_readiness() (migration 72). Targets are estimates
// agreed with the owner in December 2026; prices follow PM → Τιμολόγηση (23/12). Change them here and in PM together.
export type Readiness = {
  biz_active: number; area: string | null; area_biz: number; drivers: number; drivers_invite: number; ins_dates: number;
  brand: string | null; brand_drivers: number; biz_20: number; cars: number; cars_biz_job: number; dir_visits30: number; views30: number;
};
export type Gate = { label: string; v: number; of: number; unit?: string };
export type Stream = { name: string; when: string; why: string; gates: Gate[] };

export function revenueStreams(r: Readiness): Stream[] {
  const pctJobs = r.cars ? Math.round((r.cars_biz_job / r.cars) * 100) : 0;
  return [
    { name: "Pro για επιχειρήσεις · 19 €/μήνα ή 190 €/χρόνο", when: "Πρώτο ορόσημο", why: "Ένας πελάτης τον μήνα το πληρώνει. Δοκιμή 45 μέρες δωρεάν· 30% των 30 ≈ 170 €/μήνα, καλύπτει τα λειτουργικά.", gates: [
      { label: `Ενεργές επιχειρήσεις σε μία περιοχή${r.area ? ` (${r.area})` : ""}`, v: r.area_biz, of: 30 },
      { label: "Οδηγοί", v: r.drivers, of: 1000 },
      { label: "Επιχειρήσεις με 20+ πελάτες στην εφαρμογή", v: r.biz_20, of: 10 },
    ] },
    { name: "Πρόσθετα Pro: προκαταβολή, μηνύματα υπενθύμισης, επιπλέον χρήστης", when: "Μαζί με το Pro", why: "Προκαταβολή 3 €/μήνα + 1,5% (μόνο Pro) · 100 μηνύματα SMS/Viber/WhatsApp 6 € Pro, 8 € Free · επιπλέον χρήστης 7 €/μήνα (μόνο Pro).", gates: [
      { label: `Ενεργές επιχειρήσεις σε μία περιοχή${r.area ? ` (${r.area})` : ""}`, v: r.area_biz, of: 30 },
    ] },
    { name: "Μηνύματα σε οδηγούς της μάρκας", when: "50+ οδηγοί μιας μάρκας", why: "Τιμή ανά αποστολή, κλιμακωτά: email 15/29/49 € (Pro 12/24/39 €), SMS/Viber/WhatsApp 25/49/89 € (Pro 20/39/69 €). Κάτω από 10 παραλήπτες δεν στέλνουμε ποτέ.", gates: [
      { label: `Οδηγοί της πιο συχνής μάρκας${r.brand ? ` (${r.brand})` : ""}`, v: r.brand_drivers, of: 50 },
    ] },
    { name: "«Προτεινόμενη» στην περιοχή · 19 € Pro, 25 € Free", when: "100+ οδηγοί στην περιοχή", why: "Έως 3 θέσεις ανά τύπο και περιοχή· πιο κάτω από 100 οδηγούς δεν πουλιέται.", gates: [
      { label: "Οδηγοί (σύνολο· ο κανόνας μετρά ανά περιοχή)", v: r.drivers, of: 100 },
      { label: "Προβολές καταλόγου, 30 ημέρες", v: r.dir_visits30, of: 1000 },
    ] },
    { name: "Ασφάλειες (αίτημα προσφοράς στην ανανέωση)", when: "Δοκιμή από 500, έσοδα από 5.000", why: "Κάθε 1.000 ημερομηνίες ≈ 85 λήξεις τον μήνα· ο διαμεσολαβητής θέλει δεκάδες αιτήματα.", gates: [
      { label: "Ημερομηνίες ασφάλειας (δοκιμή)", v: r.ins_dates, of: 500 },
      { label: "Ημερομηνίες ασφάλειας (έσοδα)", v: r.ins_dates, of: 5000 },
    ] },
    { name: "Plus για οδηγούς", when: "5.000 οδηγοί", why: "Πληρώνει συνήθως 2–5%: 100–250 × 2 € τον μήνα.", gates: [
      { label: "Οδηγοί", v: r.drivers, of: 5000 },
    ] },
    { name: "Ιστορικό οχήματος για πώληση", when: "30% αυτοκίνητα με εργασία συνεργείου", why: "Χωρίς επιβεβαιωμένες εργασίες η αναφορά δεν έχει αξία.", gates: [
      { label: "Αυτοκίνητα με εργασία από επιχείρηση", v: pctJobs, of: 30, unit: "%" },
    ] },
    { name: "Διαφημίσεις", when: "10.000+ προβολές/μήνα", why: "Ακόμα και τότε ~10–30 €/μήνα στην Ελλάδα· τελευταίο.", gates: [
      { label: "Προβολές σελίδων, 30 ημέρες", v: r.views30, of: 10000 },
    ] },
  ];
}
