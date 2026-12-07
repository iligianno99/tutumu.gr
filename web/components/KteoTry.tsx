"use client";
import { useState } from "react";
import Link from "next/link";
import DateInput from "@/components/DateInput";
import Icon from "@/components/Icon";
import { daysUntil, fmtDate, today } from "@/lib/cars";

// Home page "try it": pick the KTEO date and see when Tutumu would remind you.
// The date is kept in the browser and fills in the KTEO step after sign-up (CarWizard).
export const KTEO_KEY = "tutumu-kteo";
const shift = (d: string, days: number) => { const [y, m, dd] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, dd + days)).toISOString().slice(0, 10); };

export default function KteoTry({ signedIn }: { signedIn: boolean }) {
  const [d, setD] = useState("");
  const n = d ? daysUntil(d) : 0;
  const msg = !d ? null
    : n > 30 ? <>Θα σου θυμίσουμε στις <b>{fmtDate(shift(d, -30))}</b> και στις <b>{fmtDate(shift(d, -7))}</b>. Εσύ απλώς πας.</>
    : n > 7 ? <>Λήγει σε {n} μέρες. Θα σου θυμίσουμε στις <b>{fmtDate(shift(d, -7))}</b>, μία εβδομάδα πριν.</>
    : n >= 0 ? <>Λήγει {n === 0 ? "σήμερα" : n === 1 ? "αύριο" : `σε ${n} μέρες`}! Καλά που το κοίταξες. Από εδώ και πέρα θα σου το θυμίζουμε εμείς.</>
    : <>Έχει λήξει εδώ και {-n} {-n === 1 ? "μέρα" : "μέρες"}. Κλείσε ΚΤΕΟ το συντομότερο. Την επόμενη φορά θα σου το θυμίσουμε εμείς.</>;
  const go = () => { if (d) localStorage.setItem(KTEO_KEY, d); };
  return (
    <div className="try">
      <div className="try-h"><span className="try-ic"><Icon n="badge" s={22} /></span>
        <div><h2>Πότε λήγει το ΚΤΕΟ σου;</h2><p>Δοκίμασέ το: γράψε την ημερομηνία και δες πότε θα σου το θυμίσουμε.</p></div></div>
      <DateInput value={d} onChange={setD} min={shift(today(), -730)} max={shift(today(), 1460)} aria-label="Ημερομηνία λήξης ΚΤΕΟ" className="big-date" />
      {msg && <p className={"try-msg" + (n < 0 ? " late" : n <= 7 ? " soon" : "")}><Icon n="bell" s={18} /> <span>{msg}</span></p>}
      <Link className="btn yel lg full" href={signedIn ? "/garage/new" : "/eggrafi"} onClick={go}>
        {d ? "Κράτα την υπενθύμιση, δωρεάν" : "Ξεκίνα δωρεάν"}
      </Link>
      {d && <p className="try-note">Η ημερομηνία θα είναι ήδη συμπληρωμένη όταν προσθέσεις το αυτοκίνητό σου.</p>}
    </div>
  );
}
