"use client";
import { useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { eur, roadTax, type Fuel, type Period } from "@/lib/roadTax";

// Road tax calculator on /chrisima/teli-kykloforias-2027. Estimate only; the myCAR notice is final.
const PERIODS: [Period, string, string][] = [
  ["old", "Έως 31/10/2010", "με βάση τον κυβισμό"],
  ["nedc", "1/11/2010 – 31/12/2020", "με βάση το CO₂ (NEDC)"],
  ["wltp", "Από 1/1/2021", "με βάση το CO₂ (WLTP)"],
];
const FUELS: [Fuel, string][] = [["ice", "Βενζίνη / Πετρέλαιο / Αέριο"], ["hybrid", "Υβριδικό"], ["ev", "Ηλεκτρικό"]];
const LATE: [string, number][] = [["Ιανουάριο 2027", 0.25], ["Φεβρουάριο 2027", 0.5], ["Από 1 Μαρτίου 2027", 1]];

// "Remind me": kept in the browser; when the driver adds a car (CarWizard) the road tax due date and cc are filled in.
export const ROADTAX_KEY = "tutumu-roadtax";

export default function RoadTaxCalc({ signedIn }: { signedIn: boolean }) {
  const [period, setPeriod] = useState<Period>("wltp");
  const [fuel, setFuel] = useState<Fuel>("ice");
  const [year, setYear] = useState("");
  const [cc, setCc] = useState("");
  const [co2, setCo2] = useState("");
  const num = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(/\D/g, "")));
  const r = roadTax({ period, fuel, year: num(year), cc: num(cc), co2: num(co2) });

  return (
    <div className="rtc panel" id="ypologistis">
      <h2>Υπολόγισε τα τέλη σου</h2>
      <fieldset className="rtc-g"><legend>Καύσιμο</legend>
        <div className="rtc-seg">{FUELS.map(([k, l]) => <button type="button" key={k} className={fuel === k ? "on" : ""} aria-pressed={fuel === k} onClick={() => setFuel(k)}>{l}</button>)}</div>
      </fieldset>
      {fuel !== "ev" && <>
        <fieldset className="rtc-g"><legend>Πρώτη ταξινόμηση</legend>
          <div className="rtc-seg col">{PERIODS.map(([k, l, s]) => <button type="button" key={k} className={period === k ? "on" : ""} aria-pressed={period === k} onClick={() => setPeriod(k)}><b>{l}</b><small>{s}</small></button>)}</div>
          <p className="meta rtc-hint">Η ημερομηνία που πήρε για πρώτη φορά πινακίδες. Τη βρίσκεις στην άδεια κυκλοφορίας, πεδίο Β. Για μεταχειρισμένο από το εξωτερικό, κοίτα ποια κατηγορία γράφει το ειδοποιητήριο στο myCAR.</p>
        </fieldset>
        {period === "old" ? <div className="rtc-two">
          <div><label htmlFor="rt-y">Έτος ταξινόμησης</label><input id="rt-y" inputMode="numeric" maxLength={4} placeholder="π.χ. 2007" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))} /></div>
          <div><label htmlFor="rt-cc">Κυβικά (cc)</label><input id="rt-cc" inputMode="numeric" maxLength={5} placeholder="π.χ. 1400" value={cc} onChange={(e) => setCc(e.target.value.replace(/\D/g, ""))} /></div>
        </div> : <div>
          <label htmlFor="rt-co2">Εκπομπές CO₂ (g/km)</label>
          <input id="rt-co2" inputMode="numeric" maxLength={3} placeholder="π.χ. 130" value={co2} onChange={(e) => setCo2(e.target.value.replace(/\D/g, ""))} />
          <p className="meta">Τις βρίσκεις στην άδεια κυκλοφορίας, πεδίο V.7.</p>
        </div>}
      </>}
      <div className={"rtc-res" + (r ? "" : " empty")} aria-live="polite">
        {r ? <>
          <span className="meta">Τέλη κυκλοφορίας 2027</span>
          <b className="rtc-amt">{eur(r.amount)}</b>
          <span className="meta">{r.how}</span>
          {r.amount > 0 && <details className="rtc-late"><summary>Αν καθυστερήσεις</summary>
            <ul>{LATE.map(([w, p]) => <li key={w}><span>{w} (+{p * 100}%)</span><b>{eur(Math.round(r.amount * (1 + p) * 100) / 100)}</b></li>)}</ul>
          </details>}
        </> : <span className="meta">Συμπλήρωσε τα στοιχεία για να δεις το ποσό.</span>}
      </div>
      <p className="meta rtc-note"><Icon n="info" s={16} /> Εκτίμηση από τους δημοσιευμένους πίνακες. Το ποσό που ισχύει είναι αυτό στο ειδοποιητήριο του myCAR.</p>
      <Link className="btn yel full" href={signedIn ? "/garage/new" : "/eggrafi"}
        onClick={() => localStorage.setItem(ROADTAX_KEY, JSON.stringify({ due: `${new Date().getFullYear()}-12-31`, cc: period === "old" ? num(cc) ?? null : null }))}>
        <Icon n="bell" s={18} /> Θύμισέ μου κάθε χρόνο, δωρεάν</Link>
      <p className="meta rtc-note">Κάνεις εγγραφή, προσθέτεις το αυτοκίνητο και η λήξη 31/12 μπαίνει μόνη της. Σου θυμίζουμε 30 και 7 μέρες πριν, κάθε χρόνο.</p>
    </div>
  );
}
